(function(){
let events = [];
// Fixed queue storage; overflow is explicit, never allocated in dispatch.
const INITIAL_QUEUE_CAPACITY = 16;
const MAX_DISPATCH_PER_TICK = 1024;
let lastClockMs = null;
let running = false;
const MAX_EVENT_TARGETS = 512;
let targetCount = 0;
let metrics = null;
let targetsDirty = false;

/*
 * Platform monotonic clock, injected by configure().
 * Date.now is only a fallback for platforms without a monotonic source.
 */
let NOW_MS = function () { return Date.now(); };

/* Nexus scheduler period on the Node platform. */
let TICK_MS = 10;
let CALIBRATED_TICK_MS = TICK_MS;

/*
 * Nexus global time
 *
 * GTICKS : scheduler ticks (TICK_MS per tick)
 * GSECS  : elapsed seconds since first time sync
 * GESSM  : elapsed seconds since midnight
 * GLSECS : Linux epoch seconds
 * GTIME  : true after first time sync
 */

globalThis.GTICKS = 0;
globalThis.GSECS  = 0;
globalThis.GESSM  = 0;
globalThis.GLSECS = 0;
globalThis.GTIME  = false;

let GMS = 0;
let GEPOCHMS = 0;
let GESSMMS = 0;

let syncReferenceMs = null;
let syncReferenceTicks = 0;
let firstSyncReferenceMs = 0;
let syncCount = 0;
let phaseErrorMs = 0;
let slewRemainingMs = 0;
let slewTicksRemaining = 0;

const engineStats = {
    unknown_emits: 0,
    overflow: 0,
    missed: 0,
    multipass: 0,
    dispatch_limit: 0,
    emitted: 0,
    handled: 0,
    pending: 0,
    pending_peak: 0,
    schedule_count: 0,
    idle_ticks: 0,
    interval_last: 0,
    interval_min: null,
    interval_max: 0,
    interval_total: 0,
    duration_last: 0,
    duration_min: null,
    duration_max: 0,
    duration_total: 0
};

let firstScheduleMs = null;
let lastScheduleMs = null;


/* Configure the event engine before timers are registered. */
function configure(REG, platform)
{
    if (platform && typeof platform.now_ms === 'function')
        NOW_MS = platform.now_ms;

    if (!REG || REG.tick_ms === undefined)
        return;

    let value = Number(REG.tick_ms);

    if (!Number.isFinite(value) || value < 1 || value > 1000)
        throw new RangeError('REG.tick_ms must be between 1 and 1000');

    TICK_MS = value;
    CALIBRATED_TICK_MS = value;
}


// Qualification-only tick changes: retain pending work and millisecond deadlines.
// Do not mix tick-rate epochs in interval/duration statistics.
function set_tick_ms(value)
{
    if (!Number.isInteger(value) || value < 1 || value > 100 || GTIME)
        throw new RangeError("Runtime tick change requires unsynchronised clock and 1-100 ms");
    TICK_MS = CALIBRATED_TICK_MS = value;
    for (const e of events)
        if (e.period > 0) e.ticks = Math.max(1, Math.round(e.period / TICK_MS));
}

function reset_timing_stats()
{
    firstScheduleMs = lastScheduleMs = null;
    engineStats.schedule_count = engineStats.idle_ticks = 0;
    for (const prefix of ["interval", "duration"]) {
        engineStats[prefix + "_last"] = 0;
        engineStats[prefix + "_min"] = null;
        engineStats[prefix + "_max"] = 0;
        engineStats[prefix + "_total"] = 0;
    }
}

function tick_ms()
{
    return TICK_MS;
}


function now_ms()
{
    return Number(NOW_MS());
}


function elapsed_ms(start, end)
{
    return end - start;
}


function timing_interval(o, v)
{
    o.interval_last = v;
    o.interval_total += v;
    if (o.interval_min === null || v < o.interval_min) o.interval_min = v;
    if (v > o.interval_max) o.interval_max = v;
}

function timing_duration(o, v)
{
    o.duration_last = v;
    o.duration_total += v;
    if (o.duration_min === null || v < o.duration_min) o.duration_min = v;
    if (v > o.duration_max) o.duration_max = v;
}

function timing_pending(o, v)
{
    o.pending_last = v;
    o.pending_total += v;
    if (o.pending_min === null || v < o.pending_min) o.pending_min = v;
    if (v > o.pending_max) o.pending_max = v;
}

function timing_execution(o, v)
{
    o.execution_last = v;
    o.execution_total += v;
    if (o.execution_min === null || v < o.execution_min) o.execution_min = v;
    if (v > o.execution_max) o.execution_max = v;
}

function timing_reaction(o, v)
{
    o.reaction_last = v;
    o.reaction_total += v;
    if (o.reaction_min === null || v < o.reaction_min) o.reaction_min = v;
    if (v > o.reaction_max) o.reaction_max = v;
}

/*
 * Average normal behaviour without allowing the single fastest or slowest
 * occurrence to distort it.  Until three samples exist there is nothing to
 * trim, so return the ordinary average.
 */
function trimmed_average(total, minimum, maximum, count)
{
    if (!count)
        return 0;

    if (count < 3)
        return total / count;

    return (total - minimum - maximum) / (count - 2);
}


function find(name)
{
    for (let i = 0; i < events.length; i++) {
        if (events[i].name === name)
            return events[i];
    }

    return null;
}


function make_queue(capacity)
{
    const queue = new Array(capacity);
    for (let i = 0; i < capacity; i++)
        queue[i] = {gp: undefined, sid: null, emitted_ms: 0};
    return queue;
}

function add_event(name, fa, gp)
{
    let e = find(name);

    if (typeof fa !== 'function') throw new TypeError('CORE target must be a function: ' + name);
    if (e && e.targets.some(t => t.fa === fa)) return e;
    if (targetCount >= MAX_EVENT_TARGETS) { if (metrics) metrics.full(); throw new RangeError('CORE target table full: ' + name); }
    // V9 permits MID history subscriptions and UI subscriptions during reactions.
    // New storage is allocated only on explicit registration, never by emit.
    if (e) { e.targets.push({fa,errors:0}); e.target_count++; targetCount++; track_target(); return e; }

    e = {
        name: name,
        fa: fa,
        targets: [{fa,errors:0}],
        target_count: 1,
        gp: gp,

        // Fixed reusable ring allocated at registration.
        queue: make_queue(INITIAL_QUEUE_CAPACITY),
        qhead: 0,
        qcount: 0,
        overflow: 0,
        missed: 0,
        active: true,
        armed: true,

        // every / after
        period: 0,
        ticks: 0,
        next: 0,
        repeat: false,

        // when / lwhen
        when: -1,
        lwhen: -1,

        // used by disable / enable
        paused: 0,

        // execution timing
        tflag: false,
        time: 0,
        tmin: 0,
        tmax: 0,

        // Iris instrumentation. This does not alter event semantics.
        emitted: 0,
        handled: 0,
        errors: 0,
        queue_peak: 0,
        reaction_last: 0,
        reaction_min: null,
        reaction_max: 0,
        reaction_total: 0,
        pending_last: 0,
        pending_min: null,
        pending_max: 0,
        pending_total: 0,
        execution_last: 0,
        execution_min: null,
        execution_max: 0,
        execution_total: 0
    };

    events.push(e);
    targetCount++;
    track_target();
    return e;
}


function track_target()
{
    if (!metrics) return;
    metrics.added(targetCount);
    if (MAX_EVENT_TARGETS - targetCount === 1) {
        const warning = find('cor.warning');
        if (warning && warning.target_count)
            mark_ready(warning, { remaining: 1 });
    }
}

function target_stats() { return metrics ? metrics.targets() : null; }

/* Attach once at startup. Keeping this out of configure avoids changing a
 * load-time choice during ordinary scheduler reconfiguration. */
function attach_metrics(factory)
{
    if (metrics) throw new Error('COR metrics already loaded');
    metrics = factory({now: now_ms, state: metric_state});
}
function metric_state()
{
    return {events, targetCount, capacity: MAX_EVENT_TARGETS,
        tick_ms:TICK_MS, calibrated_tick_ms:CALIBRATED_TICK_MS,
        clock_sync_count:syncCount, clock_phase_error_ms:phaseErrorMs,
        clock_slew_remaining_ms:slewRemainingMs, logical_elapsed_ms:GMS};
}
function metrics_enabled() { return metrics !== null; }
function reset_metrics() { return metrics ? metrics.reset() : null; }
function metrics_period() { return metrics ? metrics.period() : null; }

/*
 * Normal event.
 */
function on(name, fa, gp)
{
    return add_event(name, fa, gp);
}


/* Remove only this function. Never move slots while delivery is in progress. */
function off(name, fa)
{
    if (typeof fa !== 'function')
        throw new TypeError('CORE target must be a function: ' + name);
    const e = find(name);
    if (!e) return false;
    const target = e.targets.find(target => target.fa === fa);
    if (!target) return false;
    target.fa = null;
    e.target_count--;
    targetCount--;
    if (metrics) metrics.removed(e);
    if (e.timer_owner === fa) e.timer_owner = null;
    if (e.fa === fa) e.fa = null;
    e.targets_dirty = true;
    targetsDirty = true;
    if (!running) compact_targets();
    return true;
}


/* Reclaim target slots and empty events after the scheduler pass. */
function compact_targets()
{
    if (!targetsDirty) return;
    for (let i = events.length - 1; i >= 0; i--) {
        const e = events[i];
        if (!e.targets_dirty) continue;
        e.targets_dirty = false;
        if (!e.target_count) {
            if (metrics) metrics.cancelled(e);
            engineStats.pending -= e.qcount;
            e.qcount = 0;
            e.queue.length = 0;
            e.qhead = 0;
            events.splice(i, 1);
        }
        else {
            let write = 0;
            for (let read = 0; read < e.targets.length; read++) {
                const target = e.targets[read];
                if (target.fa !== null) e.targets[write++] = target;
            }
            e.targets.length = write;
            e.fa = e.targets[0].fa;
        }
    }
    targetsDirty = false;
}


/*
 * Queue one occurrence of an event.
 *
 * EMIT never runs a reaction and never replaces earlier data. The Nexus
 * scheduler is the only code which removes entries from this queue.
 */
function emit(name, gp, sid)
{
    let e = find(name);

    if (!e || !e.target_count) {
        if (metrics) metrics.unknown();
        engineStats.unknown_emits++;
        return false;
    }

    return mark_ready(e, gp, sid);
}


function mark_ready(e, gp, sid)
{
    let now = now_ms();
    let data = gp !== undefined ? gp : e.gp;

    if (e.qcount === e.queue.length) {
        e.overflow++;
        engineStats.overflow++;
        return false;
    }
    const slot = e.queue[(e.qhead + e.qcount) % e.queue.length];
    slot.gp = data;
    slot.sid = sid === undefined ? null : sid;
    slot.emitted_ms = now;
    e.qcount++;
    if (metrics) metrics.emitted(e);
    e.emitted++;
    engineStats.emitted++;
    engineStats.pending++;

    if (engineStats.pending > engineStats.pending_peak)
        engineStats.pending_peak = engineStats.pending;

    let pending = e.qcount;
    if (pending > e.queue_peak)
        e.queue_peak = pending;
    return true;
}


function pending_count(e)
{
    return e.qcount;
}


/* Scheduling belongs to the event; ON only adds a delivery target. */
function timer_event(name, fa, gp, kind, value)
{
    const existing = find(name);
    if (existing && existing.timer_kind && existing.timer_owner !== fa) {
        if (existing.timer_kind !== kind || existing.timer_value !== value)
            throw new Error('CORE timer already configured: ' + name);
        add_event(name, fa, gp);
        return { event: existing, configure: false };
    }
    const event = add_event(name, fa, gp);
    event.timer_owner = fa;
    event.timer_kind = kind;
    event.timer_value = value;
    return { event: event, configure: true };
}


/*
 * Repeat every period milliseconds.
 */
function every(name, period, fa, gp)
{
    if (!Number.isFinite(period) || period <= 0) throw new RangeError('Positive period required');
    const timer = timer_event(name, fa, gp, 'every', period);
    const e = timer.event;
    if (!timer.configure) return e;

    e.period = period;
    e.ticks = Math.max(1, Math.round(period / TICK_MS));
    e.next = GMS + period;

    e.repeat = true;
    e.when = -1;
    e.lwhen = -1;

    e.active = true;
    e.armed = true;

    return e;
}


/*
 * Run once after period milliseconds.
 */
function after(name, period, fa, gp)
{
    if (!Number.isFinite(period) || period <= 0) throw new RangeError('Positive period required');
    const timer = timer_event(name, fa, gp, 'after', period);
    const e = timer.event;
    if (!timer.configure) return e;

    e.period = period;
    e.ticks = Math.max(1, Math.round(period / TICK_MS));
    e.next = GMS + period;

    e.repeat = false;
    e.when = -1;
    e.lwhen = -1;

    e.active = true;
    e.armed = true;

    return e;
}


/*
 * Run once each day when GESSM reaches essm.
 *
 * Example:
 *
 * EE.when("morning", 8 * 3600, morning, null);
 *
 * If today's time has already passed when the event
 * is created, wait until the next midnight.
 */
function when(name, essm, fa, gp)
{
    const timer = timer_event(name, fa, gp, 'when', essm);
    const e = timer.event;
    if (!timer.configure) return e;

    e.when = essm;
    e.lwhen = -1;

    e.period = 0;
    e.ticks = 0;
    e.next = 0;
    e.repeat = false;

    e.active = true;
    e.armed = (GESSM <= essm);

    return e;
}


/*
 * Run once when Linux seconds reaches lsecs.
 *
 * Example:
 *
 * EE.lwhen("job", 1788108000, job, null);
 */
function lwhen(name, lsecs, fa, gp)
{
    const timer = timer_event(name, fa, gp, 'lwhen', lsecs);
    const e = timer.event;
    if (!timer.configure) return e;

    e.lwhen = lsecs;
    e.when = -1;

    e.period = 0;
    e.ticks = 0;
    e.next = 0;
    e.repeat = false;

    e.active = true;
    e.armed = true;

    return e;
}


/*
 * Temporarily disable an event.
 *
 * every()/after() retain their remaining tick delay.
 * when()/lwhen() retain their real-world target.
 */
function disable(name)
{
    let e = find(name);

    if (!e)
        return false;

    if (!e.active)
        return true;

    e.active = false;
    e.paused = GMS;

    return true;
}


/*
 * Re-enable an event.
 */
function enable(name)
{
    let e = find(name);

    if (!e)
        return false;

    if (e.active)
        return true;

    /*
     * Preserve remaining time for relative timers.
     */
    if (e.next > 0)
        e.next += GMS - e.paused;

    e.paused = 0;
    e.active = true;

    return true;
}


/*
 * Called once every TICK_MS.
 */
function schedule()
{
    if (running) throw new Error('Recursive schedule');
    running = true;
    try {
    const pass = metrics ? metrics.passStart() : null;
    let scheduleStart = now_ms();
    let handledAtStart = engineStats.handled;

    if (firstScheduleMs === null)
        firstScheduleMs = scheduleStart;

    if (lastScheduleMs !== null) {
        let interval = elapsed_ms(lastScheduleMs, scheduleStart);
        timing_interval(engineStats, interval);
    }
    lastScheduleMs = scheduleStart;
    engineStats.schedule_count++;

    GTICKS++;
    let increment = lastClockMs === null ? TICK_MS : Math.max(0, scheduleStart - lastClockMs);
    lastClockMs = scheduleStart;
    const elapsed = increment;

    /* Spread phase correction over future scheduler passes. */
    if (slewTicksRemaining > 0) {
        let correction = slewRemainingMs / slewTicksRemaining;
        let limit = elapsed * 0.10;

        correction = Math.max(-limit, Math.min(limit, correction));
        increment += correction;
        slewRemainingMs -= correction;
        slewTicksRemaining--;
    }

    GMS += elapsed;
    GEPOCHMS += increment;
    GESSMMS += increment;

    const dayCrossed = GESSMMS >= 86400000;
    if (dayCrossed || GESSMMS < 0)
        GESSMMS = ((GESSMMS % 86400000) + 86400000) % 86400000;

    GSECS = Math.floor(GMS / 1000);
    GESSM = Math.floor(GESSMMS / 1000);
    GLSECS = Math.floor(GEPOCHMS / 1000);

    /* Midnight: rearm daily events and notify the platform. */
    if (dayCrossed) {
        for (let i = 0; i < events.length; i++) {
            let e = events[i];

            if (e.when >= 0)
                e.armed = true;
        }

        emit("midnight");
    }


    /*
     * First convert timer conditions into normal queued events.
     */
    for (let i = 0; i < events.length; i++) {

        let e = events[i];

        /*
         * Disabled events do nothing.
         */
        if (!e.active)
            continue;


        /*
         * every() / after()
         */
        if (e.next > 0 && GMS >= e.next) {

            if (mark_ready(e)) {
                if (e.repeat) {
                    // One reaction per due timer per tick; skip missed periods,
                    // retaining original phase rather than flooding the queue.
                    const periods = Math.floor((GMS - e.next) / e.period) + 1;
                    e.next += periods * e.period;
                    e.missed += periods - 1;
                    engineStats.missed += periods - 1;
                } else e.next = 0;
            }
        }


        /*
         * when()
         *
         * >= means the event is not lost if the
         * scheduler passes over the exact second.
         */
        if (e.when >= 0 &&
            e.armed &&
            GESSM >= e.when) {

            if (mark_ready(e)) e.armed = false;
        }


        /*
         * lwhen()
         */
        if (e.lwhen >= 0 &&
            e.armed &&
            GLSECS >= e.lwhen) {

            if (mark_ready(e)) e.armed = false;
        }


    }

    // Run to completion across passes. Each event gets a bounded snapshot
    // of its pending work, so self-emission cannot starve the next event.
    let budget = MAX_DISPATCH_PER_TICK;
    let passes = 0;
    let progressed;
    if (engineStats.pending > 0) do {
        progressed = false;
        passes++;
        const eventLimit = events.length;
        for (let i = 0; i < eventLimit; i++) events[i].dispatch_count = events[i].active ? events[i].qcount : 0;
        for (let i = 0; i < eventLimit && budget > 0; i++) {
            const e = events[i];
            let count = e.dispatch_count;
            while (count-- > 0 && budget > 0 && e.active && e.target_count) {
                budget--;
                progressed = true;
            const slot = e.queue[e.qhead];
            // Capture before releasing: a reaction can emit into this slot.
            const gp = slot.gp;
            const sid = slot.sid;
            const emittedMs = slot.emitted_ms;
            const occurrence = metrics ? {gp,sid,emitted_ms:emittedMs} : null;
            slot.gp = undefined;
            slot.sid = null;
            slot.emitted_ms = 0;
            e.qhead = (e.qhead + 1) % e.queue.length;
            e.qcount--;
            let dispatchStart = now_ms();
            timing_pending(e, elapsed_ms(emittedMs, dispatchStart));
            e.handled++;
            engineStats.handled++;
            engineStats.pending--;

            let executionStart = dispatchStart;
            const sample = metrics ? metrics.deliveryStart(e, occurrence) : null;
            const targetLimit = e.targets.length;
            try {
                for (let index=0; index<targetLimit; index++) {
                    const target=e.targets[index];
                    if (!target.fa) continue;
                    try { target.fa(gp,sid); }
                    catch (err) { target.errors++; e.errors++; if (metrics) metrics.error(e); console.error('CORE target error: event=' + e.name, err); }
                }
            }
            finally {
                if (metrics) metrics.deliveryEnd(e, occurrence, sample);
                let completed = now_ms();
                let execution = elapsed_ms(executionStart, completed);
                timing_execution(e, execution);
                timing_reaction(e, elapsed_ms(emittedMs, completed));

                // Retain the original timing field names for compatibility.
                e.time = execution;
                e.tmin = e.execution_min;
                e.tmax = e.execution_max;
            }
        }

        }
    } while (progressed && engineStats.pending > 0 && budget > 0);
    if (passes > 1) engineStats.multipass += passes - 1;
    if (budget === 0 && engineStats.pending > 0) engineStats.dispatch_limit++;

    if (engineStats.handled === handledAtStart)
        engineStats.idle_ticks++;

    timing_duration(engineStats, elapsed_ms(scheduleStart, now_ms()));
    if (metrics) metrics.passEnd(pass, passes);
    } finally { running = false; compact_targets(); }
}


/*
 * Synchronise and calibrate Nexus time from an authoritative reference.
 * The reference source is deliberately unknown to the scheduler.
 *
 * First sync establishes absolute time. Later syncs measure the effective
 * duration of one scheduler pass and spread any phase error over future
 * passes. Higher levels therefore see smooth monotonic time, never a coarse
 * correction step.
 */
function sync(essm, lsecs)
{
    let referenceEssmMs = Number(essm) * 1000;
    let referenceEpochMs = Number(lsecs) * 1000;

    if (!Number.isFinite(referenceEssmMs) ||
        !Number.isFinite(referenceEpochMs))
        return false;

    if (!GTIME) {
        GTICKS = 0;
        // Relative deadlines and uptime must survive first wall-clock sync.

        GESSMMS = referenceEssmMs;
        GEPOCHMS = referenceEpochMs;
        GESSM = Math.floor(referenceEssmMs / 1000);
        GLSECS = Math.floor(referenceEpochMs / 1000);

        CALIBRATED_TICK_MS = TICK_MS;
        syncReferenceMs = referenceEpochMs;
        firstSyncReferenceMs = referenceEpochMs - GMS;
        syncReferenceTicks = 0;
        syncCount = 1;
        phaseErrorMs = 0;
        slewRemainingMs = 0;
        slewTicksRemaining = 0;
        GTIME = true;
        return true;
    }

    let tickSpan = GTICKS - syncReferenceTicks;
    let referenceElapsed = referenceEpochMs - syncReferenceMs;

    if (tickSpan <= 0 || referenceElapsed <= 0)
        return false;

    let measuredTick = referenceElapsed / tickSpan;

    /* Reject a clearly broken or discontinuous reference sample. */
    if (measuredTick < TICK_MS * 0.25 ||
        measuredTick > TICK_MS * 4)
        return false;

    CALIBRATED_TICK_MS = measuredTick;

    /*
     * Correct the accumulated phase smoothly over approximately the next
     * reference interval. schedule() also limits correction to 10% per pass.
     */
    phaseErrorMs =
        referenceEpochMs - GEPOCHMS;
    slewRemainingMs = phaseErrorMs;
    slewTicksRemaining = tickSpan;

    syncReferenceMs = referenceEpochMs;
    syncReferenceTicks = GTICKS;
    syncCount++;

    return true;
}


/*
 * Display scheduler state.
 */
function list_events()
{
    console.log("");
    console.log("Scheduler:", scheduler_stats());
    console.log("Events:");

    for (let i = 0; i < events.length; i++) {

        let e = events[i];

        console.log(
            i,
            e.name,
            "active=" + e.active,
            "armed=" + e.armed,
            "pending=" + pending_count(e),
            "queue_peak=" + e.queue_peak,
            "emitted=" + e.emitted,
            "handled=" + e.handled,
            "reaction=" + e.reaction_last.toFixed(3) + "ms",
            "reaction_max=" + e.reaction_max.toFixed(3) + "ms",
            "execution=" + e.execution_last.toFixed(3) + "ms",
            "execution_max=" + e.execution_max.toFixed(3) + "ms",
            "errors=" + e.errors
        );
    }
}


function scheduler_stats()
{
    let intervalCount = Math.max(0, engineStats.schedule_count - 1);
    let wallElapsed = firstScheduleMs !== null && lastScheduleMs !== null
        ? elapsed_ms(firstScheduleMs, lastScheduleMs)
        : 0;
    let nominalElapsed = intervalCount * TICK_MS;

    return {
        tick_ms: TICK_MS,
        calibrated_tick_ms: CALIBRATED_TICK_MS,
        tick_offset_ms: CALIBRATED_TICK_MS - TICK_MS,
        clock_sync_count: syncCount,
        clock_phase_error_ms: phaseErrorMs,
        clock_slew_remaining_ms: slewRemainingMs,
        logical_elapsed_ms: GMS,
        schedule_count: engineStats.schedule_count,
        wall_elapsed_ms: wallElapsed,
        nominal_elapsed_ms: nominalElapsed,
        timing_ratio: nominalElapsed ? wallElapsed / nominalElapsed : 0,
        idle_ticks: engineStats.idle_ticks,
        busy_ticks: engineStats.schedule_count - engineStats.idle_ticks,
        idle_percent: engineStats.schedule_count
            ? engineStats.idle_ticks * 100 / engineStats.schedule_count
            : 0,
        interval_last_ms: engineStats.interval_last,
        interval_min_ms: engineStats.interval_min,
        interval_max_ms: engineStats.interval_max,
        interval_average_ms: intervalCount
            ? engineStats.interval_total / intervalCount
            : 0,
        duration_last_ms: engineStats.duration_last,
        duration_min_ms: engineStats.duration_min,
        duration_max_ms: engineStats.duration_max,
        duration_average_ms: engineStats.schedule_count ? engineStats.duration_total / engineStats.schedule_count : 0,
        emitted: engineStats.emitted,
        handled: engineStats.handled,
        pending: engineStats.pending,
        pending_peak: engineStats.pending_peak,
        unknown_emits: engineStats.unknown_emits,
        overflow: engineStats.overflow,
        missed: engineStats.missed,
        multipass: engineStats.multipass,
        dispatch_limit: engineStats.dispatch_limit
    };
}


function event_stats(name)
{
    let e = find(name);
    if (!e) return null;

    return {
        name: e.name,
        target_count: e.target_count,
        active: e.active,
        ready: pending_count(e) > 0,
        pending: pending_count(e),
        queue_peak: e.queue_peak,
        overflow: e.overflow,
        missed: e.missed,
        emitted: e.emitted,
        handled: e.handled,
        errors: e.errors,
        reaction_last_ms: e.reaction_last,
        reaction_min_ms: e.reaction_min,
        reaction_max_ms: e.reaction_max,
        reaction_average_ms: trimmed_average(
            e.reaction_total, e.reaction_min, e.reaction_max, e.handled),
        pending_last_ms: e.pending_last,
        pending_min_ms: e.pending_min,
        pending_max_ms: e.pending_max,
        pending_average_ms: trimmed_average(
            e.pending_total, e.pending_min, e.pending_max, e.handled),
        execution_last_ms: e.execution_last,
        execution_min_ms: e.execution_min,
        execution_max_ms: e.execution_max,
        execution_average_ms: trimmed_average(
            e.execution_total, e.execution_min, e.execution_max, e.handled)
    };
}


function stats(name)
{
    if (name) return event_stats(name);

    return {
        scheduler: scheduler_stats(),
        events: events.map(function (e) { return event_stats(e.name); })
    };
}


/* Node/CommonJS compatibility helpers. */
function eventNames()
{
    return events.map(function (event) { return event.name; });
}

function listenerCount(name)
{
    const e = find(name);
    return e ? e.target_count : 0;
}

function clock()
{
    return {
        ticks: GTICKS,
        seconds: GSECS,
        essm: GESSM,
        epoch: GLSECS,
        synced: GTIME
    };
}

globalThis.IRIS_EE=Object.freeze({
    configure,
    tick_ms,
    set_tick_ms,
    reset_timing_stats,
    on,
    emit,
    every,
    after,
    when,
    lwhen,
    disable,
    enable,
    schedule,
    sync,
    list_events,
    eventNames,
    listenerCount,
    clock,
    stats,
    off,
    scheduler_stats,
    target_stats,
    attach_metrics,
    metrics_enabled,
    reset_metrics,
    metrics_period
});
})();
