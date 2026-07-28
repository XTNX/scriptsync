variable "aws_region" {
  type    = string
  default = "eu-central-1"
}

variable "environment" {
  type    = string
  default = "production"
}

variable "db_instance_class" {
  type    = string
  default = "db.t3.micro"
}

variable "app_domain" {
  type    = string
  default = "scriptsync.example.com"
}
