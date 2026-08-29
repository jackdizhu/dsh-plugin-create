{
  "name": "{{PLUGIN_NAME}}-client",
  "version": "0.1.0",
  "description": "{{PLUGIN_DESCRIPTION}}",
  "type": "module",
  "main": "./dist/host.js",
  "exports": {
    ".": "./dist/host.js",
    "./client": "./dist/index.cjs",
    "./package.json": "./package.json"
  },
  "files": [
    "dist",
    "README.md"
  ],
  "scripts": {
    "clean": "rm -rf dist"
  },
  "keywords": [
    "dsh-plugin",
    "deepseek-harness",
    "cordis",
    "dsh-client"
  ],
  "author": "{{PLUGIN_AUTHOR}}",
  "license": "MIT",
  "dsh": {
    "client": {
      "platform": "web"
    }
  },
  "peerDependencies": {},
  "dependencies": {}
}
