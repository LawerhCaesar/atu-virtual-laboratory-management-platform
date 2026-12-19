from config.settings import *
DATABASES={"default":{"ENGINE":"django.db.backends.sqlite3","NAME":BASE_DIR/"review-evidence/2026-12-17-corrections/preview.sqlite3"}}
DEBUG=True
ALLOWED_HOSTS=["localhost","127.0.0.1","testserver"]
MEDIA_ROOT=BASE_DIR/"review-evidence/2026-12-17-corrections/media"
EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend"
