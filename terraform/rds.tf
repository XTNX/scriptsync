resource "aws_db_instance" "main" {
  identifier     = "scriptsync-${var.environment}"
  engine         = "postgres"
  engine_version = "16.4"
  instance_class = var.db_instance_class

  allocated_storage     = 20
  max_allocated_storage = 100
  storage_encrypted     = true

  db_name  = "scriptsync"
  username = "scriptsync"

  manage_master_user_password   = true
  master_user_secret_kms_key_id = aws_kms_key.db.key_id

  vpc_security_group_ids = [aws_security_group.db.id]
  db_subnet_group_name   = aws_db_subnet_group.main.name

  backup_retention_period = 7
  deletion_protection     = true
  skip_final_snapshot     = false

  performance_insights_enabled = true
}

resource "aws_kms_key" "db" {
  description = "ScriptSync DB encryption key"
}

resource "aws_security_group" "db" {
  name        = "scriptsync-db-${var.environment}"
  description = "Allow PostgreSQL from app instances"

  ingress {
    from_port       = 5432
    to_port         = 5432
    protocol        = "tcp"
    security_groups = [aws_security_group.app.id]
  }
}

resource "aws_security_group" "app" {
  name        = "scriptsync-app-${var.environment}"
  description = "App server security group"

  ingress {
    from_port   = 3000
    to_port     = 3000
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }
}

resource "aws_db_subnet_group" "main" {
  name       = "scriptsync-${var.environment}"
  subnet_ids = [] # Populate with actual VPC subnet IDs
}
