{ pkgs }:

let
  inherit (pkgs.stdenv) hostPlatform;
  mold = pkgs.callPackage ./mold.nix { };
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
      nixfmt-tree
      nodejs_24
    ]
    ++ lib.optional hostPlatform.isLinux time
    ++ lib.optional (hostPlatform.system == "aarch64-darwin") mold;
in
pkgs.mkShellNoCC {
  packages = tools;
  passthru = { inherit tools; };
  # The Darwin packer uses the host SDK.
  shellHook = pkgs.lib.optionalString hostPlatform.isDarwin ''
    unset DEVELOPER_DIR SDKROOT
  '';
}
