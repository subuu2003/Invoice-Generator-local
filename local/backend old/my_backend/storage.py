from storages.backends.s3boto3 import S3Boto3Storage


# Uploads (user images, pdf, etc)
class MediaStorage(S3Boto3Storage):
    location = "edrcontainer1/media"
    file_overwrite = False


# Static files (admin css/js)
class StaticStorage(S3Boto3Storage):
    location = "edrcontainer1/static"
    default_acl = "public-read"
