lang-en.json holds the English text of the interface: Syncthing's own texts and
those that only Syncshell Web UI has. The key is the text in the source.

The other languages start from Syncthing's translations, which its community
makes at

 https://hosted.weblate.org/projects/syncthing/

Texts that Syncthing does not have were translated for Syncshell Web UI. The
two Chinese catalogs are by Infinifar. Corrections are welcome as a pull
request; tests/locale.test.mjs checks that nothing is missing.

A text with a number may have one form for each plural category of the language
(one, few, many, other).
