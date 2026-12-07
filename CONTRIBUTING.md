# Contributing

Thank you for your interest in contributing! Here's how to get started.

## Prerequisites

- [List required tools: Node.js, Rust, Flutter, etc.]
- [List required accounts: GitHub, Stellar testnet, etc.]

## Development setup

1. Clone the repository:
   ```bash
   git clone https://github.com/[ORG]/[REPO].git
   cd [REPO]
   ```

2. Install dependencies:
   ```bash
   # Adjust for your project
   npm install          # Node.js
   cargo build          # Rust/Soroban
   flutter pub get      # Flutter
   ```

3. Set up environment variables:
   ```bash
   cp .env.example .env
   # Edit .env with your values
   ```

## Running tests

```bash
# Adjust for your project
npm test             # Node.js
cargo test           # Rust
flutter test         # Flutter
```

## Code style

- Follow the existing code style
- Run the linter before submitting: `npm run lint` / `cargo clippy` / `dart analyze`
- Write tests for new functionality

## Pull request process

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/my-feature`
3. Make your changes
4. Run tests and linting
5. Commit with a clear message
6. Push and open a pull request
7. Wait for review

## Reporting issues

Open an issue on GitHub with:
- A clear description of the problem
- Steps to reproduce
- Expected vs actual behavior
- Environment details (OS, versions, etc.)