"""Serve published gallery photos separately from private customer uploads."""
from pathlib import Path

from django.core.files.storage import default_storage
from django.http import FileResponse, Http404
from django.shortcuts import get_object_or_404

from .models import ContentPage, ExpertProfile, PortfolioProject, QuoteInvitation


def _image(name):
    if not name or Path(name).suffix.lower() not in {".png", ".jpg", ".jpeg", ".webp", ".gif", ".avif"}:
        raise Http404
    try:
        response = FileResponse(default_storage.open(name, "rb"))
    except (ValueError, OSError):
        raise Http404
    response["Cache-Control"] = "private, no-store"
    response["X-Content-Type-Options"] = "nosniff"
    return response


def media_image(request, path):
    if not request.user.is_staff:
        published = {
            "experts": (ExpertProfile, "photo", {"is_featured": True}),
            "portfolio": (PortfolioProject, "image", {"is_published": True, "expert__is_featured": True}),
            "pages": (ContentPage, "cover_image", {"is_published": True}),
        }
        prefix = path.partition("/")[0]
        if prefix not in published:
            raise Http404
        model, field, filters = published[prefix]
        if not model.objects.filter(**filters, **{field: path}).exists():
            raise Http404
    return _image(path)


def invitation_image(request, token):
    invitation = get_object_or_404(
        QuoteInvitation.objects.select_related("request"), token=token, completed=False,
    )
    return _image(invitation.request.space_photo.name)
