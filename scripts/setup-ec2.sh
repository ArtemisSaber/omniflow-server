#!/bin/bash
# Fix MTU for NAT64 (Avoid fragmentation timeouts)
# Standard EC2 MTU is 9001, but NAT64/IPv6-only needs 1280-1500.
# We dynamically detect the primary interface (e.g., ens5, enp0s1).
PRIMARY_IFACE=$(ip -6 route show default | grep -oP '(?<=dev )[^ ]+' | head -n1)
if [ -n "$PRIMARY_IFACE" ]; then
    echo "Setting MTU to 1280 on $PRIMARY_IFACE..."
    ip link set dev "$PRIMARY_IFACE" mtu 1280 || true
fi

# Use a public DNS64/NAT64 resolver via systemd-resolved (VPC-Safe)
# This prepends the NAT64 resolvers without breaking internal VPC DNS (172.31.0.2).
mkdir -p /etc/systemd/resolved.conf.d
cat <<EOF > /etc/systemd/resolved.conf.d/nat64.conf
[Resolve]
DNS=2a00:1098:2c::1 2a01:4f8:c2c:123f::1
Domains=~.
EOF

# Restart systemd-resolved to apply changes
systemctl restart systemd-resolved || true

# Verification: Can we actually see ghcr.io (IPv4-only)?
if ! curl -s -I -6 --connect-timeout 5 https://ghcr.io/v2/ > /dev/null; then
    echo "WARNING: Cannot reach ghcr.io via NAT64. Check VPC egress (Security Groups) or NAT64 resolvers."
fi

# Install dependencies (must happen after DNS is set if in IPv6-only subnet)
yum install -y jq docker
systemctl enable --now docker
usermod -aG docker ec2-user

# Configure Docker daemon for NAT64 and IPv6 support
# This ensures Docker can resolve and route to IPv4-only services via NAT64
mkdir -p /etc/docker
cat <<EOF > /etc/docker/daemon.json
{
  "ipv6": true,
  "fixed-cidr-v6": "fd00::/80",
  "dns": ["2a00:1098:2c::1", "2a01:4f8:c2c:123f::1"]
}
EOF

# Restart Docker to apply daemon and MTU changes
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

# Perform docker login as ec2-user
# This ensures credentials are saved to /home/ec2-user/.docker/config.json
# so the deployment listener (running as ec2-user) can pull images.
echo "$GHCR_PAT" | sudo -u ec2-user docker login ghcr.io -u "$GH_USERNAME" --password-stdin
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
