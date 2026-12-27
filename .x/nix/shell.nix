{ pkgs }:

let
  inherit (pkgs.stdenv) hostPlatform;
  # The pinned nixpkgs predates mold's Mach-O linker.
  mold = pkgs.fetchzip {
    name = "mold-3.1.0";
    url = "https://github.com/rui314/mold/releases/download/v3.1.0/mold-3.1.0-arm64-macos.tar.gz";
    hash = "sha256-TyPjXrPFk0/I9CuMcMHnKeyVMs82tXu59iGdvTReFLI=";
  };
  tools =
    with pkgs;
    [
      bash
      coreutils
      diffutils
      findutils
      gh
      gitMinimal
      gnugrep
      gnused
      hyperfine
      jq
      just
      nixfmt-tree
      nodejs_24
    ]
    ++ lib.optional hostPlatform.isLinux time
    ++ lib.optional (hostPlatform.system == "aarch64-darwin") mold;
in
pkgs.mkShellNoCC {
  packages = tools;
  passthru = { inherit tools mold; };
  # The Darwin packer uses the host SDK.
  shellHook = pkgs.lib.optionalString hostPlatform.isDarwin ''
    unset DEVELOPER_DIR SDKROOT
  '';
}
