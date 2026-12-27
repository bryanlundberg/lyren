{ fetchzip }:

# The pinned nixpkgs predates mold's Mach-O linker.
fetchzip {
  name = "mold-3.1.0";
  url = "https://github.com/rui314/mold/releases/download/v3.1.0/mold-3.1.0-arm64-macos.tar.gz";
  hash = "sha256-TyPjXrPFk0/I9CuMcMHnKeyVMs82tXu59iGdvTReFLI=";
}
