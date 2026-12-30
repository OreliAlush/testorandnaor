from django.contrib import admin
from django.urls import path
from planner.media_views import media_image, invitation_image
from django.contrib.auth import views as auth_views
from planner.views import business_dashboard, business_request, business_signup, category_request, client_request, configurator, content_page, create_client_link, experts, general_offer, home, offer, offer_thanks, public_direct_offer, public_general_offer, services, thanks, update_offer_status
from planner.intake import assistant_submit, offer_image, request_photo, ai_measurements, ai_visualization
from planner.project_ai import review_chat
from planner.conversation import understand_answer

urlpatterns = [
    path("media/<path:path>", media_image, name="media_image"),
    path("הצעה/<uuid:token>/תמונה/", invitation_image, name="invitation_image"),
    path("admin/", admin.site.urls),
    path("", home, name="home"),
    path("בקשה/שליחה/", assistant_submit, name="assistant_submit"),
    path("בקשה/ai-מדידות/", ai_measurements, name="ai_measurements"),
    path("בקשה/ai-הדמיה/", ai_visualization, name="ai_visualization"),
    path("בקשה/סיכום/", review_chat, name="review_chat"),
    path("בקשה/שיחה/", understand_answer, name="understand_answer"),
    path("בקשה/תמונה/<str:kind>/<int:pk>/<int:image_id>/", request_photo, name="request_photo"),
    path("הצעה/הדמיה/<str:kind>/<uuid:token>/", offer_image, name="offer_image"),
    path("פרגולות/", configurator, name="configurator"),
    path("תודה/", thanks, name="thanks"),
    path("הצעה/<uuid:token>/", offer, name="offer"),
    path("הצעה/תודה/", offer_thanks, name="offer_thanks"),
    path("שירותים/", services, name="services"),
    path("שירותים/<slug:slug>/", category_request, name="category_request"),
    path("מומחים/", experts, name="experts"),
    path("עמודים/<slug:slug>/", content_page, name="content_page"),
    path("לעסקים/הרשמה/", business_signup, name="business_signup"),
    path("לעסקים/כניסה/", auth_views.LoginView.as_view(template_name="planner/business_login.html"), name="business_login"),
    path("לעסקים/יציאה/", auth_views.LogoutView.as_view(next_page="business_login"), name="business_logout"),
    path("לעסקים/", business_dashboard, name="business_dashboard"),
    path("לעסקים/קישור-חדש/", create_client_link, name="create_client_link"),
    path("לקוח/<uuid:token>/", client_request, name="client_request"),
    path("לעסקים/בקשה/<int:pk>/", business_request, name="business_request"),
    path("לעסקים/בקשה-כללית/<int:pk>/", general_offer, name="general_offer"),
    path("הצעה/לקוח/<uuid:token>/", public_direct_offer, name="public_direct_offer"),
    path("הצעה/כללית/<uuid:token>/", public_general_offer, name="public_general_offer"),
    path("לעסקים/סטטוס/<str:offer_type>/<uuid:token>/<str:status>/", update_offer_status, name="update_offer_status"),
]
