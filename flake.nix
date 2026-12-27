{
  description = "Lyren compiler, interpreter and development tools";

  inputs.nixpkgs.url = "github:NixOS/nixpkgs/nixpkgs-unstable";

  outputs =
    { nixpkgs, ... }:
    let
      inherit (nixpkgs) lib;
      eachSystem = lib.genAttrs [
        "aarch64-darwin"
        "x86_64-linux"
      ];
      pkgsFor = system: nixpkgs.legacyPackages.${system};
      shells = eachSystem (system: import ./.x/nix/shell.nix { pkgs = pkgsFor system; });
      packages = eachSystem (
        system:
        let
          pkgs = pkgsFor system;
          shell = shells.${system};
          lyren = pkgs.callPackage ./.x/nix/package.nix { inherit (shell) mold; };
        in
        {
          inherit lyren;
          default = lyren;
        }
        // lib.optionalAttrs pkgs.stdenv.hostPlatform.isDarwin {
          inherit (shell) mold;
          dev = pkgs.buildEnv {
            name = "lyren-dev-tools";
            paths = map lib.getBin shell.tools;
            pathsToLink = [ "/bin" ];
          };
        }
      );
    in
    {
      inherit packages;
      devShells = eachSystem (system: {
        default = shells.${system};
      });
      formatter = eachSystem (system: (pkgsFor system).nixfmt-tree);
      checks = eachSystem (system: {
        inherit (packages.${system}) lyren;
      });
    };
}
