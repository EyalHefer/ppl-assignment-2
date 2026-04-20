import { map, none, reduce } from "ramda";
import { parseL31Program, PrimOp } from "./L31-ast";
import { isCompoundSExp, isEmptySExp, isSymbolSExp, makeCompoundSExp, makeEmptySExp, CompoundSExp, EmptySExp, Value, SExpValue, SymbolSExp } from "./L31-value";
import { List, allT, cons, first, isNonEmptyList, rest } from '../shared/list';
import { isBoolean, isNumber, isString } from "../shared/type-predicates";
import { Result, makeOk, makeFailure, bind } from "../shared/result";
import { format } from "../shared/format";

export const applyPrimitive = (proc: PrimOp, args: Value[]): Result<Value> =>
    proc.op === "+" ? (allT(isNumber, args) ? makeOk(reduce((x, y) => x + y, 0, args)) :
        makeFailure(`+ expects numbers only: ${format(args)}`)) :
        proc.op === "-" ? minusPrim(args) :
            proc.op === "*" ? (allT(isNumber, args) ? makeOk(reduce((x, y) => x * y, 1, args)) :
                makeFailure(`* expects numbers only: ${format(args)}`)) :
                proc.op === "/" ? divPrim(args) :
                    proc.op === ">" ? makeOk(args[0] > args[1]) :
                        proc.op === "<" ? makeOk(args[0] < args[1]) :
                            proc.op === "=" ? makeOk(args[0] === args[1]) :
                                proc.op === "not" ? makeOk(!args[0]) :
                                    proc.op === "and" ? isBoolean(args[0]) && isBoolean(args[1]) ? makeOk(args[0] && args[1]) :
                                        makeFailure(`Arguments to "and" not booleans: ${format(args)}`) :
                                        proc.op === "or" ? isBoolean(args[0]) && isBoolean(args[1]) ? makeOk(args[0] || args[1]) :
                                            makeFailure(`Arguments to "or" not booleans: ${format(args)}`) :
                                            proc.op === "eq?" ? makeOk(eqPrim(args)) :
                                                proc.op === "string=?" ? makeOk(args[0] === args[1]) :
                                                    proc.op === "cons" ? makeOk(consPrim(args[0], args[1])) :
                                                        proc.op === "car" ? carPrim(args[0]) :
                                                            proc.op === "cdr" ? cdrPrim(args[0]) :
                                                                proc.op === "list" ? makeOk(listPrim(args)) :
                                                                    proc.op === "pair?" ? makeOk(isPairPrim(args[0])) :
                                                                        proc.op === "number?" ? makeOk(typeof (args[0]) === 'number') :
                                                                            proc.op === "boolean?" ? makeOk(typeof (args[0]) === 'boolean') :
                                                                                proc.op === "symbol?" ? makeOk(isSymbolSExp(args[0])) :
                                                                                    proc.op === "string?" ? makeOk(isString(args[0])) :
                                                                                        proc.op === "dict" ? makeOk(dictPrim(args[0])) :
                                                                                            proc.op === "get" ? getPrim(args[0], args[1]) :
                                                                                                proc.op === "dict?" ? makeOk(isDict(args[0])) :
                                                                                                    makeFailure(`Bad primitive op: ${format(proc.op)}`);

const minusPrim = (args: Value[]): Result<number> => {
    // TODO complete
    const x = args[0], y = args[1];
    if (isNumber(x) && isNumber(y)) {
        return makeOk(x - y);
    }
    else {
        return makeFailure(`Type error: - expects numbers ${format(args)}`);
    }
};

const divPrim = (args: Value[]): Result<number> => {
    // TODO complete
    const x = args[0], y = args[1];
    if (isNumber(x) && isNumber(y)) {
        return makeOk(x / y);
    }
    else {
        return makeFailure(`Type error: / expects numbers ${format(args)}`);
    }
};

const eqPrim = (args: Value[]): boolean => {
    const x = args[0], y = args[1];
    if (isSymbolSExp(x) && isSymbolSExp(y)) {
        return x.val === y.val;
    }
    else if (isEmptySExp(x) && isEmptySExp(y)) {
        return true;
    }
    else if (isNumber(x) && isNumber(y)) {
        return x === y;
    }
    else if (isString(x) && isString(y)) {
        return x === y;
    }
    else if (isBoolean(x) && isBoolean(y)) {
        return x === y;
    }
    else {
        return false;
    }
};

const carPrim = (v: Value): Result<Value> =>
    isCompoundSExp(v) ? makeOk(v.val1) :
        makeFailure(`Car: param is not compound ${format(v)}`);

const cdrPrim = (v: Value): Result<Value> =>
    isCompoundSExp(v) ? makeOk(v.val2) :
        makeFailure(`Cdr: param is not compound ${format(v)}`);

const consPrim = (v1: Value, v2: Value): CompoundSExp =>
    makeCompoundSExp(v1, v2);

export const listPrim = (vals: List<Value>): EmptySExp | CompoundSExp =>
    isNonEmptyList<Value>(vals) ? makeCompoundSExp(first(vals), listPrim(rest(vals))) :
        makeEmptySExp();

const isPairPrim = (v: Value): boolean =>
    isCompoundSExp(v);

// L31
export const dictPrim = (v: Value): EmptySExp | CompoundSExp =>
    isCompoundSExp(v) ?
        isCompoundSExp(v.val1) ?
            makeCompoundSExp(makeCompoundSExp(v.val1.val1, v.val1.val2), dictPrim(v.val2)) :
            makeEmptySExp() :
        makeEmptySExp();

export const getPrim = (dict: Value, key: Value): Result<Value> =>
    isCompoundSExp(dict) ?
        isCompoundSExp(dict.val1) ?
            isSymbolSExp(dict.val1.val1) ?
                eqPrim([dict.val1.val1, key]) ?
                    makeOk(dict.val1.val2) :
                    getPrim(dict.val2, key) :
                makeFailure("Invalid dict key / Not found") :
            makeFailure("Invalid dict element") :
        makeFailure("Invalid dict");


export const isDict = (dict: Value): boolean =>
    isDictInternal(dict, [])

const isDictInternal = (dict: Value, keys: List<SymbolSExp>): boolean =>
    isEmptySExp(dict) ?
        true :
        isCompoundSExp(dict) ?
            isCompoundSExp(dict.val1) ?
                isSymbolSExp(dict.val1.val1) ?
                    !keys.map((v) => eqPrim([v, (dict.val1 as CompoundSExp).val1])).reduce((acc, cur) => acc || cur, false) ? // If dict already contains key with the same name
                        true && isDictInternal(dict.val2, keys.concat(dict.val1.val1)) :
                        false :
                    false :
                false :
            false;