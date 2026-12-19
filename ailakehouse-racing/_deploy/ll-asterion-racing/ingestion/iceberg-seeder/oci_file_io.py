from pyiceberg.io.fsspec import FsspecFileIO

def property_bool(properties, name, default=False):
    value = clean(properties.get(name))
    if not value:
        return default
    return value.lower() in {"1", "true", "yes", "y", "on"}


def first_property(properties, *names):
    for name in names:
        value = properties.get(name)
        if value is not None and value != "":
            return str(value)
    return None


class OCIS3FsspecFileIO(FsspecFileIO):
    """FSSpec FileIO tuned for OCI Object Storage's S3-compatible endpoint."""

    def _get_fs(self, scheme, hostname=None):
        if scheme not in {"s3", "s3a", "s3n"}:
            return super()._get_fs(scheme, hostname)

        from s3fs import S3FileSystem

        force_virtual = property_bool(self.properties, "s3.force-virtual-addressing", False)
        client_kwargs = {
            "endpoint_url": first_property(self.properties, "s3.endpoint"),
            "aws_access_key_id": first_property(self.properties, "s3.access-key-id", "client.access-key-id"),
            "aws_secret_access_key": first_property(self.properties, "s3.secret-access-key", "client.secret-access-key"),
            "aws_session_token": first_property(self.properties, "s3.session-token", "client.session-token"),
            "region_name": first_property(self.properties, "s3.region", "client.region"),
        }
        client_kwargs = {key: value for key, value in client_kwargs.items() if value}
        config_kwargs = {
            "signature_version": "s3v4",
            "request_checksum_calculation": "when_required",
            "response_checksum_validation": "when_required",
            "s3": {
                "addressing_style": "virtual" if force_virtual else "path",
                "payload_signing_enabled": False,
            },
        }

        return S3FileSystem(
            anon=property_bool(self.properties, "s3.anonymous", False),
            client_kwargs=client_kwargs,
            config_kwargs=config_kwargs,
        )


def clean(value):
    return str(value or "").strip().strip('"').strip("'")
