# Omniflow Server (White-Label Framework)

A specialized **White-Labeled Multi-Tenant Framework** designed for high-scale enterprise delivery.

This repository is **not** a standard backend server; it is a **Distribution Kernel** that allows multiple distinct clients to run on a shared, version-controlled core while maintaining their own unique business logic extensions.

## 🏛️ Architecture: The "Core-Kernel" Pattern

To satisfy the requirement of a white-labeled framework, we use a strict separation of concerns:

*   **The Kernel (`src/modules/*/core`)**:
    *   Immutable, shared business logic.
    *   Distributed via **Git Submodules** to ensure all tenants run the exact same version of the truth.
*   **The Tenant Layer (`src/modules/*/custom`)**:
    *   Hot-swappable overrides.
    *   The **Dynamic Gateway** analyzes requests at runtime to decide whether to serve the "Default White Label" behavior or the "Tenant Specific" override.

## 🚀 Key Framework Capabilities

*   **Multi-Tenancy at Function Level**: Override specific routes without forking the entire module.
*   **Dynamic Plugin System**: Modules are loaded via filesystem discovery, allowing for drop-in feature additions.
*   **Strict TDD Gates**: 80% coverage is enforced to prevent regressions in the shared kernel.holds (lines, functions, branches, statements).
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
