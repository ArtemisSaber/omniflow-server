#!/bin/bash

# Configuration
QUEUE_URL="${SQS_QUEUE_URL}"
REGION="${AWS_REGION}"
# Docker repository names MUST be lowercase
IMAGE_REPO="ghcr.io/artemissaber/omniflow-server"
CONTAINER_NAME="omniflow-server"

# Enable dual-stack (IPv6) support for AWS CLI
export AWS_USE_DUALSTACK_ENDPOINT=true

echo "Starting SQS listener for $IMAGE_REPO in $REGION..."

while true; do
  # Receive message from SQS
  MESSAGE=$(aws sqs receive-message \
    --queue-url "$QUEUE_URL" \
    --region "$REGION" \
    --wait-time-seconds 20 \
    --query 'Messages[0]' \
    --output json)

  if [ "$MESSAGE" != "null" ] && [ -n "$MESSAGE" ]; then
    RECEIPT_HANDLE=$(echo "$MESSAGE" | jq -r '.ReceiptHandle')
    BODY=$(echo "$MESSAGE" | jq -r '.Body')
    
    echo "Received message body: $BODY"
    
    # Extract image tag
    IMAGE_TAG=$(echo "$BODY" | jq -r '.image_tag')
    
    if [ "$IMAGE_TAG" != "null" ] && [ -n "$IMAGE_TAG" ]; then
      echo "New image detected: $IMAGE_TAG. Pulling and restarting..."
      
      # Pull new image
      if docker pull "$IMAGE_REPO:$IMAGE_TAG"; then
        # Stop and remove old container
        docker stop "$CONTAINER_NAME" || true
        docker rm "$CONTAINER_NAME" || true
        
        # Start new container
        docker run -d \
          --name "$CONTAINER_NAME" \
          -p 80:80 \
          -p 443:443 \
          "$IMAGE_REPO:$IMAGE_TAG"
        
        echo "Deployment complete for $IMAGE_TAG"
        
        # Delete message from queue
        aws sqs delete-message \
          --queue-url "$QUEUE_URL" \
          --region "$REGION" \
          --receipt-handle "$RECEIPT_HANDLE"
      else
        echo "Failed to pull image $IMAGE_REPO:$IMAGE_TAG"
      fi
    else
      echo "Invalid or empty image tag in message: $BODY"
    fi
  fi
done
