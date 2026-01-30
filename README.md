# Omniflow Server

A robust, modular Node.js/Express server built with a strong focus on **Test-Driven Development (TDD)** and **Developer Experience (DX)**.

## 🚀 Key Features

*   **Modular Architecture**: Built with scalable localized modules (`src/modules/*/core`).
*   **TypeScript**: Full type safety across the application.
*   **Best-in-Class TDD**:
    *   **Vitest**: Fast, modern test runner compatible with Jest APIs.
    *   **Strict Coverage**: Enforced 80% code coverage thresholds (lines, functions, branches, statements).
    *   **Automated Hooks**: Pre-commit hooks via Husky ensure no broken code enters the repo.
*   **CI/CD Ready**: Automated Docker builds (multi-arch), GHCR registry integration, and AWS SQS deployment triggers.

## 🛠️ Getting Started

### Prerequisites

*   Node.js (v20+)
*   Docker (optional, for containerization)

### Installation

```bash
npm install
```

### Development

Start the development server with hot-reloading:

```bash
npm run dev
```

## 🧪 Test-Driven Development (TDD)

We prioritize code quality. This project is configured to make TDD effortless and efficient.

### Running Tests

*   **Run all tests**:
    ```bash
    npm test
    ```
*   **Check Coverage**:
    Generate a detailed text and HTML coverage report.
    ```bash
    npm run test:coverage
    ```
*   **Test Related Files**:
    Run tests only for changed files (optimal for fast feedback loops during development).
    ```bash
    npm run test:related
    ```

### Quality Gates

*   **Pre-commit Hooks**: Husky runs `type-check` and `test:coverage` before every commit. You cannot commit broken code or code that drops coverage below 80%.
*   **CI Pipeline**: GitHub Actions automatically builds multi-arch Docker images (AMD64/ARM64) and pushes to GHCR.

## 📦 Deployment & DevOps

The `scripts/` directory contains utilities for AWS EC2 deployment:

*   `setup-ec2.sh`: Bootstraps an EC2 instance with Docker, resets `resolv.conf` for NAT64 (IPv6 support), and configures access.
*   `deploy-listener.sh`: Listens for SQS messages to trigger zero-downtime updates.

## 🏗️ Docker

Build and run the container locally:

```bash
docker build -t omniflow-server .
docker run -p 3000:3000 omniflow-server
```
