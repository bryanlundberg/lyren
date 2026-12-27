/* The first call of each function ends as if a signal came first, and nobody asks it
   again. The next one gives an answer of its own and tells how many calls there were
   and what it got. */
#include <errno.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>
#include <sys/stat.h>
#include <unistd.h>

static int is_early(int *calls) {
    if (++*calls > 1) return 0;
    errno = EINTR;
    return 1;
}

static int facts(const char *name, const char *path, struct stat *record, int calls) {
    dprintf(2, "%s %d %s ", name, calls, path);
    memset(record, 255, sizeof *record);
    record->st_mode = 0100640;
    record->st_size = 0x100000002;
    record->st_mtimespec.tv_sec = 0x300000004;
    record->st_mtimespec.tv_nsec = 5;
    return 0;
}

int stat(const char *path, struct stat *record) {
    static int calls;
    return is_early(&calls) ? -1 : facts("stat", path, record, calls);
}

int lstat(const char *path, struct stat *record) {
    static int calls;
    return is_early(&calls) ? -1 : facts("lstat", path, record, calls);
}

ssize_t readlink(const char *path, char *room, size_t count) {
    static int calls;
    if (is_early(&calls)) return -1;
    dprintf(2, "readlink %d %s %zu ", calls, path, count);
    memcpy(room, "link", 4);
    return 4;
}

/* The position has eight bytes at a multiple of eight, and all of them are written. */
ssize_t __getdirentries64(int file, void *room, size_t count, off_t *position) {
    static int calls;
    if (is_early(&calls)) return -1;
    char *from = room, *place = (char *)position;
    int apart = place + 8 <= from || from + count <= place;
    int offset = (uintptr_t)position % 8;
    dprintf(2, "entries %d %d %zu %d %d ", calls, file, count, offset, apart);
    memset(position, 255, 8);
    memset(room, 'n', count);
    return (ssize_t)count;
}

/* The low word of this place is zero, but it is one. */
char *getcwd(char *room, size_t count) {
    static int calls;
    if (is_early(&calls)) return NULL;
    dprintf(2, "getcwd %d %zu ", calls, count);
    memcpy(room, "/here", 6);
    return (char *)0x100000000;
}
