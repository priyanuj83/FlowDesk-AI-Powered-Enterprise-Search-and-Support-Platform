import uuid

import boto3
from botocore.config import Config as BotoConfig
from botocore.exceptions import ClientError

from app.config import settings


def _get_s3_client():
    return boto3.client(
        "s3",
        endpoint_url=settings.minio_endpoint,
        aws_access_key_id=settings.minio_access_key,
        aws_secret_access_key=settings.minio_secret_key,
        config=BotoConfig(signature_version="s3v4"),
        region_name="us-east-1",
    )


def upload_file(file_content: bytes, filename: str) -> str:
    """Upload a file to MinIO/S3 and return the s3 key."""
    s3 = _get_s3_client()
    s3_key = f"{uuid.uuid4().hex}/{filename}"
    s3.put_object(
        Bucket=settings.minio_bucket,
        Key=s3_key,
        Body=file_content,
    )
    return s3_key


def download_file(s3_key: str) -> bytes:
    """Download a file from MinIO/S3 and return its content."""
    s3 = _get_s3_client()
    response = s3.get_object(Bucket=settings.minio_bucket, Key=s3_key)
    return response["Body"].read()


def delete_file(s3_key: str) -> bool:
    """Delete a file from MinIO/S3. Returns True if successful."""
    s3 = _get_s3_client()
    try:
        s3.delete_object(Bucket=settings.minio_bucket, Key=s3_key)
        return True
    except ClientError:
        return False
