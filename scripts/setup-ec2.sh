#!/bin/bash
# Fix MTU for NAT64 (Avoid fragmentation timeouts)
# Standard EC2 MTU is 9001, but NAT64/IPv6-only often needs 1280-1500
ip link set dev eth0 mtu 1280 || true

# Use a public DNS64/NAT64 resolver to reach IPv4-only services (like ghcr.io)
cat <<EOF > /etc/resolv.conf
nameserver 2a00:1098:2c::1
nameserver 2a01:4f8:c2c:123f::1
nameserver 2a00:1098:2b::1
EOF

# Install dependencies (must happen after DNS is set if in IPv6-only subnet)
yum install -y jq docker
systemctl enable --now docker
usermod -aG docker ec2-user

# Restart Docker to ensure it picks up the new DNS and MTU
systemctl restart docker || true

# Enable dual-stack (IPv6) support for AWS CLI
export AWS_USE_DUALSTACK_ENDPOINT=true
# Fetch GHCR credentials from Secrets Manager (stored as JSON) and login
# Replace 'OMNIFLOW_GHCR_SECRETS' with your actual secret ID if different
SECRETS_JSON=$(aws secretsmanager get-secret-value --secret-id GH_PACKAGES_READ_CONFIG --query SecretString --output text --region ap-northeast-3)
GHCR_PAT=$(echo "$SECRETS_JSON" | jq -r '.GHCR_PAT')
GH_USERNAME=$(echo "$SECRETS_JSON" | jq -r '.GH_USERNAME')

if [ -z "$GHCR_PAT" ] || [ -z "$GH_USERNAME" ] || [ "$GHCR_PAT" == "null" ]; then
    echo "Error: Failed to retrieve GHCR credentials from secret JSON"
    exit 1
fi

echo "$GHCR_PAT" | docker login ghcr.io -u "$GH_USERNAME" --password-stdin
# Setup environment
mkdir -p /etc/omniflow
cat <<EOF > /etc/omniflow/env
SQS_QUEUE_URL=https://sqs.ap-northeast-3.amazonaws.com/246932324411/CICD_queue
AWS_REGION=ap-northeast-3
EOF
chmod 600 /etc/omniflow/env
# Install listener script
aws s3 cp s3://amzn-s3-bucket-for-ec2-setup-script/deploy-listener.sh --endpoint-url https://s3.dualstack.ap-northeast-3.amazonaws.com /usr/local/bin/deploy-listener.sh
chmod +x /usr/local/bin/deploy-listener.sh
# Setup systemd service
aws s3 cp s3://amzn-s3-bucket-for-ec2-setup-script/omniflow-deploy.service --endpoint-url https://s3.dualstack.ap-northeast-3.amazonaws.com /etc/systemd/system/omniflow-deploy.service
systemctl daemon-reload
systemctl enable --now omniflow-deploy
