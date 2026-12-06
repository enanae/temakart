temakart, offline copy
======================

This folder holds the whole temakart app, with its embedding models, so it
can run on a computer with no internet connection, for example inside TSD
or Educloud Research, or on a university-managed laptop.

Start it
--------
Windows:          double-click start-windows.bat
Mac and Linux:    run ./start-mac-linux.sh in a terminal
Any system:       python3 serve.py   (or: py -3 serve.py on Windows)

It needs Python 3 and a web browser (Chrome, Edge or Firefox). It prints an
address such as http://127.0.0.1:8765/ and opens it. Only this computer can
reach that address. Opening app/index.html directly from the folder does not
work, because browsers block the app's background workers on pages opened
from disk.

What it does with your data
---------------------------
Read app/data-flow.html (also at the address above, under "How is this
measured?"). In short: your interview file is read by the browser on this
computer, your work is kept in this browser's storage on this computer, and
nothing is sent anywhere. In this offline copy the app does not check for
newer versions; the only requests it makes are for its own files, to the
small server on this same computer.

Check the copy
--------------
SHA256SUMS.txt lists a checksum for every file. On Linux or Mac:
    sha256sum -c SHA256SUMS.txt
The same checksums are published with the release on GitHub.

Version
-------
The version is shown at the foot of every page and in app/version.json.
