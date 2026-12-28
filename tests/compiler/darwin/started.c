/* The first call of each function ends as if a signal came first. A read, a second
   number, a lock and a wait are asked again, and nothing else. The other calls give
   answers of their own and tell what they got. The first and the third call of fcntl
   that sets a flag and the first one that asks for a number fail with no memory. */
#include <crt_externs.h>
#include <errno.h>
#include <fcntl.h>
#include <stdarg.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>
#include <sys/file.h>
#include <sys/uio.h>
#include <sys/wait.h>
#include <unistd.h>

static int is_early(int *calls) {
    if (++*calls > 1) return 0;
    errno = EINTR;
    return 1;
}

ssize_t read(int file, void *room, size_t count) {
    static int calls;
    struct iovec part = {room, count};
    if (file == 0 && calls < 2) {
        ++calls;
        errno = EINTR;
        return -1;
    }
    return readv(file, &part, 1);
}

pid_t fork(void) {
    static int calls;
    return is_early(&calls) ? -1 : 42;
}

pid_t waitpid(pid_t pid, int *status, int options) {
    static int calls;
    if (is_early(&calls)) return -1;
    *status = 0x500;
    dprintf(2, "waitpid %d %d %d ", calls, pid, options);
    return pid;
}

int dup2(int from, int to) {
    static int calls;
    if (is_early(&calls)) return -1;
    dprintf(2, "dup2 %d %d %d ", calls, from, to);
    return to;
}

int flock(int file, int operation) {
    static int calls;
    if (is_early(&calls)) return -1;
    dprintf(2, "flock %d %d %d ", calls, file, operation);
    return 0;
}

/* The third call gives a position of 2 GiB, which a word cannot hold. */
off_t lseek(int file, off_t offset, int whence) {
    static int calls;
    if (is_early(&calls)) return -1;
    dprintf(2, "lseek %d %d %lld %d ", calls, file, (long long)offset, whence);
    return calls > 2 ? (off_t)0x80000000 : 5;
}

int pipe(int ends[2]) {
    static int calls;
    if (is_early(&calls)) return -1;
    ends[0] = 3;
    ends[1] = 4;
    dprintf(2, "pipe %d ", calls);
    return 0;
}

int close(int file) {
    dprintf(2, "close %d ", file);
    return 0;
}

int fcntl(int file, int command, ...) {
    static int flags, numbers;
    va_list more;
    va_start(more, command);
    int third = va_arg(more, int);
    va_end(more);
    dprintf(2, "fcntl %d %d %d ", file, command, third);
    int sets = command == F_SETFD;
    int calls = sets ? ++flags : ++numbers;
    if (sets ? calls == 1 || calls == 3 : calls == 1) {
        errno = ENOMEM;
        return -1;
    }
    return sets ? 0 : 8;
}

/* The low word of this place is zero, but it is one. */
FILE *tmpfile(void) {
    static int calls;
    return is_early(&calls) ? NULL : (FILE *)0x100000000;
}

int fileno(FILE *file) {
    dprintf(2, "fileno %d ", file == (FILE *)0x100000000);
    return 9;
}

int fclose(FILE *file) {
    dprintf(2, "fclose %d ", file == (FILE *)0x100000000);
    errno = EBADF;
    return EOF;
}

int execve(const char *path, char *const words[], char *const variables[]) {
    int count = 0;
    dprintf(2, "execve %s ", path);
    for (; words[count]; ++count) dprintf(2, "[%s] ", words[count]);
    dprintf(2, "%s ",
            variables == NULL                 ? "null"
            : variables == words + count      ? "sentinel"
            : variables == *_NSGetEnviron()   ? "inherited"
                                              : "other");
    errno = ENOENT;
    return -1;
}

int proc_pidpath(int pid, void *room, uint32_t count) {
    dprintf(2, "proc_pidpath %d %u ", pid == getpid(), count);
    memcpy(room, "/here", 5);
    return 5;
}
