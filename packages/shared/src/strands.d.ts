import { z } from 'zod';
export type StrandId = 'CNT' | 'SUB' | 'CMP' | 'CPS' | 'ADD' | 'PV' | 'MDA' | 'MUL' | 'FRA' | 'DEC' | 'GEO' | 'MEA' | 'TIM' | 'MON' | 'DAT' | 'ALG' | 'PUZ' | 'DIV' | 'FAC' | 'CRD' | 'NSY' | 'RAT' | 'EXP' | 'FUN' | 'STA' | 'PRB' | 'HSN' | 'HSA' | 'HSF' | 'HSG' | 'HSS';
/** 03 §1.1: strands that hold v1 skills, in spec order. */
export declare const ACTIVE_STRANDS: readonly ["CNT", "SUB", "CMP", "CPS", "ADD", "PV", "MDA", "MUL", "FRA", "DEC", "GEO", "MEA", "TIM", "MON", "DAT", "ALG", "PUZ"];
/** 03 §1.2: codes reserved for later grades; no v1 skills. */
export declare const RESERVED_STRANDS: readonly ["DIV", "FAC", "CRD", "NSY", "RAT", "EXP", "FUN", "STA", "PRB", "HSN", "HSA", "HSF", "HSG", "HSS"];
export declare const STRAND_IDS: readonly ["CNT", "SUB", "CMP", "CPS", "ADD", "PV", "MDA", "MUL", "FRA", "DEC", "GEO", "MEA", "TIM", "MON", "DAT", "ALG", "PUZ", "DIV", "FAC", "CRD", "NSY", "RAT", "EXP", "FUN", "STA", "PRB", "HSN", "HSA", "HSF", "HSG", "HSS"];
export declare const strandIdSchema: z.ZodEnum<{
    CNT: "CNT";
    SUB: "SUB";
    CMP: "CMP";
    CPS: "CPS";
    ADD: "ADD";
    PV: "PV";
    MDA: "MDA";
    MUL: "MUL";
    FRA: "FRA";
    DEC: "DEC";
    GEO: "GEO";
    MEA: "MEA";
    TIM: "TIM";
    MON: "MON";
    DAT: "DAT";
    ALG: "ALG";
    PUZ: "PUZ";
    DIV: "DIV";
    FAC: "FAC";
    CRD: "CRD";
    NSY: "NSY";
    RAT: "RAT";
    EXP: "EXP";
    FUN: "FUN";
    STA: "STA";
    PRB: "PRB";
    HSN: "HSN";
    HSA: "HSA";
    HSF: "HSF";
    HSG: "HSG";
    HSS: "HSS";
}>;
//# sourceMappingURL=strands.d.ts.map