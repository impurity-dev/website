<!-- What is being simulated, and why it is built this way. -->
<details class="how">
    <summary>what is being simulated, and why it is built this way</summary>
    <ul>
        <li>
            <b>Ledger</b>: three shards, each a leader and two followers in three zones. A write is acknowledged once a majority has it, and lands in the shard's <b>outbox</b> in the
            same step, so what happened and the message saying so never disagree.
        </li>
        <li>
            <b>Event log</b>: one replicated log of three machines, read by partition and offset. Offered twice, a write is kept once: its id is the key.
        </li>
        <li>
            <b>Delivery</b>: at least once end to end. A pump holds a <b>lease</b> for each partition and hands its records to each store; a store takes only the next offset and refuses
            a lease epoch that has passed, so the effect is exactly once. A store that lost its place says where to start again.
        </li>
        <li>
            <b>Poison</b>: a record the consumers cannot parse is retried with backoff, then set aside as a dead letter, so one bad record cannot stall its partition. Once fixed,
            the stores read the log again.
        </li>
        <li>
            <b>Two regions</b>: the west holds a copy fed over the bridge. Statuses are
            <b>last-writer-wins registers</b> ordered by hybrid logical clock, so copies converge whatever order records arrive in. The price: of two concurrent writes, one is discarded,
            acceptable only because a status is a reading and the newest reading replaces the older. Carts, counts and documents use merges that keep every write.
        </li>
        <li>
            <b>Event sourcing</b>: every store is a view of the log, and can be rebuilt from it after damage.
        </li>
        <li>It is a teaching model: the log is one consensus group rather than a leader for each partition, and there are no disk faults, log compaction or retention.</li>
    </ul>
</details>
