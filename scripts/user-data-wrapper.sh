#!/bin/bash
# Description: Wrapper script to be placed in EC2 User Data.
# It downloads the main setup script from S3 and executes it.

# 1. Enable dual-stack for S3 access in IPv6-only environments
export AWS_USE_DUALSTACK_ENDPOINT=true

# 2. Configuration (UPDATE THESE)
S3_BUCKET="amzn-s3-bucket-for-ec2-setup-script"
SETUP_SCRIPT="setup-ec2.sh"
REGION="ap-northeast-3"

# 3. Pull and Execute
aws s3 cp "s3://${S3_BUCKET}/${SETUP_SCRIPT}" /tmp/setup-ec2.sh \
  --region "${REGION}" \
  --endpoint-url "https://s3.dualstack.${REGION}.amazonaws.com"

chmod +x /tmp/setup-ec2.sh
/tmp/setup-ec2.sh
