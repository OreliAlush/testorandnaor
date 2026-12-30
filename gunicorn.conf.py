import os
import secrets

# Keep a single signing key across workers on the demo instance. Configure a
# persistent SECRET_KEY in Render to preserve sessions between deployments.
if not os.getenv("SECRET_KEY"):
    os.environ["SECRET_KEY"] = secrets.token_urlsafe(64)

# Render's start command may call gunicorn directly without using the Procfile.
timeout = 110
threads = 4
