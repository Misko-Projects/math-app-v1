export declare const DAY_MS = 86400000;
export interface EngineParams {
    /** §2.1–§2.3 Elo rating. */
    rating: {
        /** Ks(n) = ks / (1 + ksDecay·n). */
        ks: number;
        ksDecay: number;
        /** Kg(N) = kg / (1 + kgDecay·N). */
        kg: number;
        kgDecay: number;
        /** A new skill's offset is the mean prerequisite offset (n > 0) × this. */
        transferFactor: number;
        /** Weight of a slow correct answer (latency > slowFactor × expected). */
        slowWeight: number;
        slowFactor: number;
        /** Weight of a skip response. */
        skipWeight: number;
        /** Context and response multipliers of w (the §2.3 table). */
        lessonWeight: number;
        choiceWeight: number;
        /** expectedLatency default: abstract tier, manipulative (concrete or pictorial) tier, and the K multiplier. */
        expectedLatencyAbstractMs: number;
        expectedLatencyManipulativeMs: number;
        kLatencyFactor: number;
        /** A placement posterior is clamped to this range before it becomes a logit offset (E02 reading). */
        priorClamp: [number, number];
    };
    /** §2.4 rolling success controller. */
    controller: {
        window: number;
        high: number;
        low: number;
        stepUp: number;
        stepDown: number;
        cap: number;
        floor: number;
        /** The offset decays this fraction toward 0 at each session start. */
        sessionDecay: number;
    };
    /** §3 mastery ladder. */
    mastery: {
        /** last-N first attempts kept as evidence (SkillState.recent). */
        recentSize: number;
        pRef: number;
        /** k of the last n independent first attempts correct; variety = distinct formats or tiers (standard) or representations (gateway). */
        standard: {
            k: number;
            n: number;
            variety: number;
        };
        gateway: {
            k: number;
            n: number;
            variety: number;
        };
        minSessions: number;
        /** Fluent: median latency of the correct evidence attempts, needing at least this many (E02 reading). */
        fluencyMinSamples: number;
        /** Mastered: passed reviews ≥ firstReviewDays after practiced, then ≥ secondReviewDays after that. */
        firstReviewDays: number;
        secondReviewDays: number;
        /** Demotion after this many consecutive failed reviews. */
        demoteAfterFails: number;
        /** 03 §6.5: a test-out is offered at placement posterior ≥ testOutMinPrior or P(ref) ≥ testOutMinPRef. */
        testOutMinPrior: number;
        testOutMinPRef: number;
    };
    /** §4 FIRe-lite memory. */
    memory: {
        initialIntervalDays: number;
        assumedIntervalDays: number;
        /** R = retrievabilityBase^(elapsed / I). */
        retrievabilityBase: number;
        needsReviewBelow: number;
        multiplierFast: number;
        multiplierNormal: number;
        multiplierSlow: number;
        /** A correct review is "fast" at latency ≤ fastFactor × expected (E02 reading); slow is rating.slowFactor. */
        fastFactor: number;
        failureDivisor: number;
        minIntervalDays: number;
        /** Failure propagation: hard prerequisites become due within this many days. */
        atRiskDays: number;
        /** Review compression removes encompassed skills with weight ≥ this. */
        compressionMinWeight: number;
        /** Share of review tasks for mastered skills that are transfer probes. */
        transferProbeRate: number;
    };
    /** §5 placement (E03). */
    placement: {
        /** Priors by grade label relative to the child's grade g (advanced: g + 1). */
        priorBelow: number;
        priorAt: number;
        priorAbove: number;
        priorFar: number;
        /** Probe candidates have p in this range. */
        candidateRange: [number, number];
        /** Converged when no skill on or near the frontier has p in this range. */
        uncertainRange: [number, number];
        /** U(v) counts uncertain ancestors and descendants within this many hops, at this weight each. */
        uncertaintyHops: number;
        uncertaintyWeight: number;
        gatewayBoost: number;
        /** Direct prerequisites of a wrongly answered probe get this added to their score. */
        downwardBoost: number;
        /** BKT guess (numeric entry) and slip. A k-choice item uses 1/k as its guess. */
        guess: number;
        slip: number;
        /** A slow-correct posterior is blended with the prior at this weight; a skip is an incorrect answer at this weight. */
        slowBlend: number;
        skipWeight: number;
        /** Propagation factors per hop (index 0 = 1 hop). */
        lambdaUp: number[];
        lambdaDown: number[];
        /** A skill is probed at most this many times in one placement. */
        maxProbesPerSkill: number;
        /** Item budgets: the K column and the G2 (G1+) column. */
        budgetK: {
            perSession: number;
            sessions: number;
        };
        budgetG2: {
            perSession: number;
            sessions: number;
        };
        /** Incremental (per strand) mini-placement: 4–6 items. */
        miniMin: number;
        miniMax: number;
        /** This many consecutive wrongs or skips plus a frustration signal end the mini-session. */
        frustrationMisses: number;
        /** p ≥ assumedAt → assumed; p ≤ unknownAt → not known. */
        assumedAt: number;
        unknownAt: number;
        /** p of a skill already on the practiced track (practiced or assumed); it is never probed (E03 reading). */
        onTrackP: number;
    };
    /** §6.1–§6.3 session planner (E03). */
    planner: {
        /** Slices by item count (§6.1): new, review, challenge (the warmup is separate). */
        sliceK: {
            newShare: number;
            reviewShare: number;
            challengeShare: number;
        };
        sliceG2: {
            newShare: number;
            reviewShare: number;
            challengeShare: number;
        };
        /** Items per request (§6.3): the K column (also G1) and the G2 column. */
        requestItemsK: [number, number];
        requestItemsG2: [number, number];
        /** Requests offered at once. */
        requestsMin: number;
        requestsMax: number;
        /** Planning estimate of seconds per item (K column, G1+ column), used to size requests to the minutes left. */
        secondsPerItemK: number;
        secondsPerItemG2: number;
        /** Concurrent learning skills: K ≤ 2, G2 ≤ 3. */
        concurrentK: number;
        concurrentG2: number;
        /** §6.2 new-skill score weights. */
        scoreStrandBalance: number;
        scoreUnlockValue: number;
        scoreGateway: number;
        scoreInProgress: number;
        /** strandBalance = min(1, days since the strand was last practiced / this); never practiced = 1 (E03 reading). */
        strandBalanceDays: number;
        /** Warmup skill: P(ref) at least this (§6.1). */
        warmupMinP: number;
        /** Never more than this many consecutive items of one skill outside a lesson (§4). */
        maxRun: number;
        /** A lesson task uses this many items of its request's item budget, though it is not an item (E03 reading). */
        lessonItemCost: number;
    };
    /** §2.4 difficulty targets p* per context: [G1+, K]. */
    targets: {
        practice: [number, number];
        review: [number, number];
        warmup: [number, number];
        challenge: [number, number];
    };
    /** §6.4 in-session adaptation (E03). */
    adapt: {
        /** Frustration: ≥ this many wrong of the last 4, rapid wrong taps, or long idles. */
        frustrationWrongInLast4: number;
        frustrationRapidTaps: number;
        frustrationIdles: number;
        /** This many first-try wrongs in a row on a skill step its tier down. */
        tierStepWrongs: number;
        /** This many first-try wrongs on a skill in one request insert a prerequisite probe. */
        probeWrongs: number;
        /** Misconception trigger: the same misconception at least this often in the last 10 attempts on the skill. */
        misconceptionHits: number;
    };
}
export declare const PARAMS: EngineParams;
//# sourceMappingURL=params.d.ts.map