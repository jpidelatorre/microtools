# Built-in Tool Features Implemented as Registry Extensions

Hardcoding data formats or string transformation routines directly inside tool UI components creates high coupling and makes adding future formats difficult. We decided that all default tool capabilities (e.g. JSON/YAML/TOML parsing in Data Format Studio, or Base64/JWT in Text Transformer Studio) must be implemented as built-in extension modules registered to the respective tool's internal extension registry at application startup.
