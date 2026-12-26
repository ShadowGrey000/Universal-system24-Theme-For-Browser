#!/bin/sh
# Downloads the latest Universal // system24 release into your home folder on macOS and Linux.
#   curl -fsSL https://raw.githubusercontent.com/ShadowGrey000/Universal-system24-Theme-For-Browser/main/install.sh | sh
# Browsers only let you add an unpacked extension by hand, so the first time it shows the clicks that are left.
# Running it again updates the files. Your settings are kept.
#   --uninstall      remove the folder
set -eu

main() {
    releases=https://github.com/ShadowGrey000/Universal-system24-Theme-For-Browser/releases
    folder=$HOME/Universal-system24
    # Version 1.6.0 was called General. Moving its folder would make it a new extension without its settings.
    if [ ! -e "$folder" ] && [ "$(version_of "$HOME/General-system24")" ]; then folder=$HOME/General-system24; fi
    uninstall=''
    for option; do
        case $option in
            --uninstall) uninstall=1 ;;
            *) fail "Unknown option $option" ;;
        esac
    done

    current=$(version_of "$folder")
    if [ -e "$folder" ] || [ -L "$folder" ]; then
        if [ ! "$current" ] || [ -e "$folder/.git" ] || [ -L "$folder" ]; then
            fail "$folder was not made by this installer, so it was left alone. Move or rename it, then run this again."
        fi
    fi
    if [ "$uninstall" ]; then
        [ "$current" ] || { echo "Not installed in $folder."; return; }
        rm -rf "$folder"
        echo "Removed $folder."
        echo 'Now open chrome://extensions, click Remove on the Universal // system24 card, and refresh your open tabs.'
        return
    fi

    # The latest release redirects to its tag.
    tag=$(curl -fsSLI -o /dev/null -w '%{url_effective}' "$releases/latest")
    tag=${tag##*/}
    case $tag in v[0-9]*) version=${tag#v} ;; *) fail "No release found at $releases." ;; esac

    # Next to the folder, so the finished copy can be moved into place in one step.
    work=$(mktemp -d "$folder.new-XXXXXX")
    trap 'rm -rf "$work"' EXIT
    url=$releases/download/$tag/Universal-system24-$version.zip
    curl -fsSL "$url" -o "$work/release.zip"
    expected=$(curl -fsSL "$url.sha256" | cut -d ' ' -f 1)
    [ "$expected" ] && [ "$(sha256_of "$work/release.zip")" = "$expected" ] || fail 'The download does not match its checksum. Run this again.'
    if command -v unzip >/dev/null; then
        unzip -q "$work/release.zip" -d "$work"
    elif command -v python3 >/dev/null; then
        python3 -I -m zipfile -e "$work/release.zip" "$work"
    else
        fail 'This needs unzip. Install it, then run this again.'
    fi
    [ "$(version_of "$work/Universal-system24")" = "$version" ] || fail 'The download is not complete. Run this again.'
    # The browser theme can be recolored from the new tab page, so an update keeps it.
    if [ "$current" ] && [ -f "$folder/theme/manifest.json" ]; then
        rm -rf "$work/Universal-system24/theme"
        cp -R "$folder/theme" "$work/Universal-system24/theme"
    fi
    [ ! "$current" ] || mv "$folder" "$work/old"
    if ! mv "$work/Universal-system24" "$folder"; then
        [ ! "$current" ] || mv "$work/old" "$folder"
        exit 1
    fi

    echo "Universal // system24 $version is in $folder"
    if [ "$current" ]; then
        echo "It was $current. Open chrome://extensions, click the reload icon on its card, and refresh your open tabs."
    else
        cat <<EOF
Add it to your browser once:
  1. Open chrome://extensions (or edge://extensions) and turn on Developer mode.
  2. Click Load unpacked and select $folder
  3. Refresh your open tabs. If the browser asks about the new tab page, choose Keep it.
Keep the folder: the browser loads the extension from it. Run the same command again to update.
EOF
    fi
}

fail() { echo "$1" >&2; exit 1; }

sha256_of() {
    if command -v sha256sum >/dev/null; then sha256sum "$1"; else shasum -a 256 "$1"; fi | cut -d ' ' -f 1
}

# The version in a folder of this extension, or nothing for any other folder.
version_of() {
    [ -f "$1/manifest.json" ] || return 0
    grep -Eq '"name": *"(Universal|General) // system24"' "$1/manifest.json" || return 0
    sed -n 's/.*"version": *"\([0-9.]*\)".*/\1/p' "$1/manifest.json" | head -n 1
}

# Called last, so an interrupted download of this script runs nothing.
main "$@"
