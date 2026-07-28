output "media_bucket_name" {
  value = aws_s3_bucket.media.id
}

output "audio_bucket_name" {
  value = aws_s3_bucket.audio.id
}

output "cloudfront_domain" {
  value = aws_cloudfront_distribution.media.domain_name
}

output "db_endpoint" {
  value     = aws_db_instance.main.endpoint
  sensitive = true
}

output "db_secret_arn" {
  value = aws_db_instance.main.master_user_secret[0].secret_arn
}
