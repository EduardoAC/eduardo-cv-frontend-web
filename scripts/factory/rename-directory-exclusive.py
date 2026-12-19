"""Publish a staged directory with an atomic no-replace rename on macOS or Linux."""

import ctypes
import errno
import os
import sys


def publish(source, destination):
    libc = ctypes.CDLL(None, use_errno=True)
    source, destination = os.fsencode(source), os.fsencode(destination)
    if sys.platform == "darwin":
        rename = libc.renamex_np
        rename.argtypes = (ctypes.c_char_p, ctypes.c_char_p, ctypes.c_uint)
        result = rename(source, destination, 0x4)  # RENAME_EXCL
    elif sys.platform == "linux":
        rename = libc.renameat2
        rename.argtypes = (
            ctypes.c_int, ctypes.c_char_p, ctypes.c_int, ctypes.c_char_p, ctypes.c_uint
        )
        result = rename(-100, source, -100, destination, 1)  # AT_FDCWD, RENAME_NOREPLACE
    else:
        raise OSError("Atomic exclusive directory rename is unsupported on this platform")
    if result == 0:
        return 0
    error = ctypes.get_errno()
    if error in (errno.EEXIST, errno.ENOTEMPTY):
        return 73
    raise OSError(error, os.strerror(error))


if __name__ == "__main__":
    try:
        sys.exit(publish(*sys.argv[1:]))
    except (AttributeError, OSError) as error:
        sys.exit(str(error))
