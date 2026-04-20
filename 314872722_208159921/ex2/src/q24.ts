import { map, reduce } from 'ramda';
import { Program, AppExp, makeProgram, makeAppExp, makeVarRef, Exp, CExp, makeLitExp, isCExp, isDefineExp, makeDefineExp, isAtomicExp, isLitExp, isIfExp, makeIfExp, isAppExp, isProcExp, makeProcExp, isLetExp, makeLetExp, Binding, makeBinding, DictExp, isDictExp, parseL32, isNumExp, isBoolExp, isStrExp, isPrimOp, isVarRef, ProcExp } from './L32/L32-ast';
import { CompoundSExp, makeCompoundSExp, makeEmptySExp, makeSymbolSExp, SExpValue } from './L32/L32-value';
import { bind, isOk, makeOk, Result } from "../src/shared/result";

/*
Purpose: rewrite all occurrences of DictExp in a program to AppExp.
Signature: Dict2App (exp)
Type: Program -> Program
*/
export const Dict2App = (exp: Program): Program =>
    makeProgram(map(rewriteAllDictValueExp, exp.exps))

const rewriteDictExp = (e: DictExp): AppExp =>
    makeAppExp(
        makeVarRef('my_dict'),
        [makeLitExp(e.vals.reduce((acc, v) => makeCompoundSExp(makeCompoundSExp(makeSymbolSExp(v.var.var), CExpToLit(v.val)), acc), makeCompoundSExp(makeEmptySExp(), makeEmptySExp())))])

const CExpToLit = (c: CExp): SExpValue =>
    isNumExp(c) ? c.val :
        isBoolExp(c) ? c.val :
            isStrExp(c) ? c.val :
                isLitExp(c) ? c.val :
                    isPrimOp(c) ? makeSymbolSExp(c.op) :
                        isAppExp(c) ? appExpToCompoundList(c) :
                            isVarRef(c) ? makeSymbolSExp(c.var) :
                                isProcExp(c) ? procExpToCompoundList(c) :
                                    isDictExp(c) ? dictExpToCompundList(c) :
                                        "NEVER!!";

const appExpToCompoundList = (appExp: AppExp): CompoundSExp =>
    makeCompoundSExp(CExpToLit(appExp.rator), reduce((acc, v) => makeCompoundSExp(CExpToLit(v), acc), makeEmptySExp() as SExpValue, appExp.rands.reverse()))

const procExpToCompoundList = (procExp: ProcExp): CompoundSExp =>
    makeCompoundSExp(makeSymbolSExp('lambda'), makeCompoundSExp(reduce((acc, v) => makeCompoundSExp(makeSymbolSExp(v.var), acc), makeEmptySExp() as SExpValue, procExp.args.reverse()),
        reduce((acc, v) => makeCompoundSExp(CExpToLit(v), acc), makeEmptySExp() as SExpValue, procExp.body.reverse())));

const dictExpToCompundList = (dictExp: DictExp): CompoundSExp =>
    makeCompoundSExp(makeSymbolSExp('dict'), reduce((acc, v) => makeCompoundSExp(makeCompoundSExp(makeSymbolSExp(v.var.var), makeCompoundSExp(CExpToLit(v.val), makeEmptySExp())), acc), makeEmptySExp() as SExpValue, dictExp.vals.reverse()))

const rewriteAllDictValueExp = (exp: Exp): Exp =>
    isCExp(exp) ? rewriteAllDictValueCExp(exp) :
        isDefineExp(exp) ? makeDefineExp(exp.var, rewriteAllDictValueCExp(exp.val)) :
            exp;

const rewriteAllDictValueCExp = (exp: CExp): CExp =>
    isAtomicExp(exp) ? exp :
        isLitExp(exp) ? exp :
            isIfExp(exp) ? makeIfExp(rewriteAllDictValueCExp(exp.test),
                rewriteAllDictValueCExp(exp.then),
                rewriteAllDictValueCExp(exp.alt)) :
                isAppExp(exp) ? makeAppExp(rewriteAllDictValueCExp(exp.rator),
                    map(rewriteAllDictValueCExp, exp.rands)) :
                    isProcExp(exp) ? makeProcExp(exp.args, map(rewriteAllDictValueCExp, exp.body)) :
                        isLetExp(exp) ? makeLetExp(map((x: Binding) => makeBinding(x.var.var, rewriteAllDictValueCExp(x.val)), exp.bindings), map(rewriteAllDictValueCExp, exp.body)) :
                            isDictExp(exp) ? rewriteDictExp(exp) :
                                exp

/*
Purpose: Transform L32 program to L3
Signature: L32ToL3(prog)
Type: Program -> Program
*/
export const L32toL3 = (prog: Program): Program => {
    const res = convertL32ProgramToL3Program(prog);
    return isOk(res) ?
        res.value :
        makeProgram([])
}
const convertL32ProgramToL3Program = (prog: Program): Result<Program> =>
    bind(
        bind(parseL32(`(L32 (define my_dict (lambda (d) (lambda (key)
            (if (eq? d '())
            '()
            (if (eq? key (car (car d)))
            (cdr (car d))
            ((my_dict (cdr d)) key)))))) )`),
            dict_prog => makeOk(prog.exps.map(exp => rewriteAllDictValueExp(exp)).reduce((acc, v) => acc.concat(v as CExp), dict_prog.exps))),
        prog =>
            makeOk(makeProgram(prog)))

