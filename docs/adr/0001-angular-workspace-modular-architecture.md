# Use Angular Workspace Multi-Project Architecture

We need a modular architecture for Microtools that cleanly isolates core contracts, UI components, and tool plugins without third-party monorepo lock-in. We decided to use standard Angular 22 Multi-Project Workspace (`projects/microtools-app`, `projects/plugin-sdk`, `projects/core`, `projects/ui`, `projects/tools`) rather than Nx or a monolithic single-app structure. This ensures compatibility with the Angular CLI MCP Server and maintains strict dependency boundaries.
