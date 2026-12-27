/* Start a program whose stderr is a pipe nobody reads:
   piped WAY PROGRAM ARGUMENT...
   With `ignored` the system ignores SIGPIPE on start; with `default` a write ends it.
   The shell cannot take back a signal that its own caller ignores, as the suite runner
   does. */
#include <signal.h>
#include <string.h>
#include <unistd.h>

int main(int count, char **words) {
    int ends[2];
    if (count < 3 || pipe(ends) || dup2(ends[1], 2) < 0) return 126;
    close(ends[0]);
    close(ends[1]);
    signal(SIGPIPE, strcmp(words[1], "ignored") ? SIG_DFL : SIG_IGN);
    execv(words[2], words + 2);
    return 127;
}
