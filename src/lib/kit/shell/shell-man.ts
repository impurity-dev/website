/** What `man` says of each command. */
import { GRANT } from './sudo';

export const MAN: Record<string, string[]> = {
    ghost: [
        'ghost',
        'Walk unseen: the Watcher in the Rain cannot challenge you or cost you signal while it is on.',
        'Type it again to come back. Nothing in the site is behind it either way; you only miss',
        'the hunt.'
    ],
    mount: [
        'mount [<device>] <directory>',
        'Attach a disk to a directory, so that its files appear there. With one argument,',
        '/etc/fstab says which disk belongs to that directory. With none, lists what is mounted.',
        'lsblk shows the disks and where each is mounted; umount detaches one again.'
    ],
    umount: ['umount <directory>', 'Detach what is mounted on a directory. The disk is not harmed.'],
    lsblk: ['lsblk', 'List the disks (block devices) and the directory each is mounted on, if any.'],
    chmod: [
        'chmod <mode> <file>',
        'Set who may read, write and run a file. The mode is three digits: owner, group, everyone.',
        'Each digit adds 4 (read), 2 (write) and 1 (run). 600 means only the owner may read and write.',
        'ls -l shows the mode as -rw-------.'
    ],
    ssh: ['ssh [-i <key>] <host>', 'Log in to another machine with a private key. ssh ignores a key that others can read:', 'a private key must be readable by its owner alone.'],
    replay: [
        'replay <log> [--from <offset>]',
        'Bring an index up to date by reading its log from where the index stopped, in order.',
        'An index is a view of the log: replaying it again, from anywhere, gives the same view.'
    ],
    systemctl: [
        'systemctl status|start|stop|restart <unit>',
        'Services are units. status says how one is doing and why; start runs it.',
        'A unit that Requires another cannot start until that one is running.',
        'journalctl -u <unit> reads its log.'
    ],
    journalctl: ['journalctl -u <unit>', 'Read what a service has written about itself.'],
    ss: ['ss -tlnp', 'List what is listening for connections, on which port, and which program.'],
    curl: ['curl <host:port>', 'Knock on a port and read the answer. Connection refused means nothing listens there.'],
    df: ['df', 'Show what is mounted, and how big each filesystem is.'],
    hint: [
        'hint',
        'When something is in the way, the crew says what is wrong. hint says a little more each time you ask,',
        'until it says what to type. skip puzzle has the machine fix it for you.'
    ],
    skip: ['skip puzzle', 'Have the machine fix what is in the way. The way opens at once.'],
    ls: ['ls [-a] [path]', 'List what is there. -a includes hidden files.', 'In the world: what you list lights up.'],
    cd: [
        'cd <path>',
        "Move. '..' goes up, '~' or '/' goes back to the cluster.",
        'cd ~/resume leaves for the plain résumé page; on that page, cd ~/hack comes back here.',
        'Each asks first (y/N).',
        'In the world: you travel there.'
    ],
    cat: ['cat <file> ...', 'Read files. Stars work: cat */highlights.log', 'In the world: the record opens.'],
    tree: ['tree [-a] [path]', 'Draw everything underneath.'],
    find: ['find <name>', 'Search names, hidden ones too, everywhere.', 'In the world: matches nearby light up.'],
    grep: ['grep <text> [path]', 'Search inside every file under a path.', 'In the world: matches nearby light up.'],
    ps: ['ps   sudo ps aux', 'List what is running. Without sudo, only your own; sudo ps aux shows everything,', 'including what is hunting you.'],
    sudo: [
        'sudo <command>',
        "Run a command as root. A just-in-time grant from FOUR NINES' counter, carried in the glove.",
        `Scope: ${GRANT.scope.join(', ')}. After pkill the window closes, and re-authenticates.`
    ],
    pkill: ['sudo pkill <name>', 'Stop every process of a name at once: sudo pkill husk. The grant needs a moment after.'],
    pstree: ['pstree', 'What is running, as the tree of what started it. Learned over a bowl of noodles.'],
    kill: [
        'sudo kill <pid | name>',
        'Stop a process (it needs sudo). Drones and services restart after a while.',
        'When the city has made processes of its people: sudo kill <pid>, or sudo pkill husk.',
        'In the world: a drone falls, or a service goes dark and traffic reroutes.',
        'A gate still opens while its service is down. The Watcher in the Rain notices.'
    ],
    open: ['open <file.url>', 'Follow a link out of the system.'],
    fail: [
        'fail <machine|service|zone:a|bridge>',
        'Break something in the city and watch it cope. repair puts everything right.',
        'The city is a model, and says where it simplifies: the log is one consensus group with',
        'three logical partitions (real ones have their own leaders); the work a job does is a',
        'delay (what is real is placing it, fencing it and surviving the loss of its machine).'
    ],
    cordon: [
        'cordon <machine>   uncordon <machine>',
        'Take a stateless machine (ingress, registry, gateway, platform) out of service and put it',
        'back. Its callers are told it is unavailable and try another. Refused for a machine that',
        'holds state or votes in a quorum, and for the last instance of a service still serving.'
    ],
    rebalance: [
        'rebalance [<slot> <shard>]',
        'Keys fall into 12 slots; slots live on shards. With a slot and a shard, that slot moves:',
        'its shard stops taking writes to it, hands what it holds to the other shard (with the ids',
        'of the writes it took, so a repeat is taken once), then lets go. Callers are told "moved,',
        'try there". With nothing after it, slots are spread evenly, one move at a time.',
        'Simplified: one move at a time, and slots never split. Real systems split ranges too.'
    ],
    use: [
        'use <thing>',
        'Work a thing in the arcade: the change machine gives a token, the claw grabs (a token a go), the',
        'booth takes your photo, the jukebox plays the next track (use jukebox <n> picks one), the bell rings.'
    ],
    play: ['play <game>', "Play one of the arcade's cabinets, standing at it. Free tonight: no token needed."],
    inv: ['inv', 'What you carry (in the arcade: tokens, prizes, a photo strip). Same as inventory.'],
    exit: ['exit', 'Inside the arcade: back out through the doors to the street, from wherever you stand. Also leave.'],
    resume: [
        'resume',
        'Leave this terminal for the plain résumé page. It asks first: y or yes goes, anything else stays.',
        'On that page the same terminal has `hack`, which asks the same before coming back here.'
    ],
    top: [
        'top',
        'Every machine, busiest first: its state (ok, slow, cordoned, unheard, DOWN), the messages a second it',
        'is taking, whether it leads its group, and the job it is making. The pods show the same in the city.',
        'Learned over an espresso on the street: there, what is running, busiest first.'
    ],
    logs: ['logs [machine]', "The city's own log: faults, recoveries, elections and failovers. With a machine, only what names it."],
    trace: [
        'trace',
        'Follow one request from the edge through the services to the data and back, hop by hop, with the',
        'time of each. It is a real request, made for the purpose, and takes the path any other would.'
    ],
    slots: ['slots', 'Which shard holds each slot of keys, and any move in progress.'],
    jobs: [
        'jobs',
        'The jobs the scheduler has placed. A node agent beside every machine sends heartbeats; the',
        'control plane marks a silent one NotReady and places each job, under a new epoch each',
        'time, on the least busy Ready worker. A machine that lost a job and finishes it is fenced.'
    ]
};
