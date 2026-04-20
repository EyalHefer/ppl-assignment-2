import { map } from 'ramda';
import { Exp, isAppExp, isBoolExp, isDefineExp, isIfExp, isNumExp, isPrimOp, isProcExp, isProgram, isStrExp, isVarRef, Program, ProcExp, IfExp, AppExp, DefineExp, VarDecl, CExp, PrimOp } from './L3/L3-ast';
import { Value } from './L3/L3-value';
import { Result, makeFailure, makeOk, mapResult, bind } from './shared/result';
import { isNumber, isString } from './shared/type-predicates';

/*
Purpose: Transform L2 AST to JavaScript program string
Signature: l2ToJS(l2AST)
Type: [EXP | Program] => Result<string>
*/

export const l2ToJS = (exp: Exp | Program): Result<string> => {

    return isBoolExp(exp) ? makeOk(valueToJSString(exp.val)) :
        isNumExp(exp) ? makeOk(valueToJSString(exp.val)) :
            isStrExp(exp) ? makeOk(valueToJSString(exp.val)) :
                isVarRef(exp) ? makeOk(exp.var) :
                    isProcExp(exp) ? unparseProcExp(exp) :
                        isIfExp(exp) ? unparseIfExp(exp) :
                            isAppExp(exp) ? unparseAppExp(exp) :
                                isPrimOp(exp) ? isTypeCheckers(exp) ? unparseTypeCheckersDecl(exp.op) : makeOk(exp.op) :
                                    isDefineExp(exp) ? unparseDefineExp(exp) :
                                        isProgram(exp) ? unparseProgram(exp) :
                                            makeFailure("never");
}




const unparseProgram = (e: Program): Result<string> =>
    bind(mapResult(l2ToJS, e.exps), exps => makeOk(`${exps.join(";\n")}`));
const unparseProcExp = (e: ProcExp): Result<string> =>
    bind(l2ToJS(e.body[0]), x => makeOk(`((${map((x: VarDecl) => x.var, e.args).join(',')}) => ${x})`)); // You can assume that the body of the lambda contains one expression
const unparseIfExp = (e: IfExp): Result<string> =>
    bind(l2ToJS(e.test), test => bind(l2ToJS(e.then), then => bind(l2ToJS(e.alt), alt => makeOk(`(${test} ? ${then} : ${alt})`))));
const unparseDefineExp = (e: DefineExp): Result<string> =>
    bind(l2ToJS(e.val), val => makeOk(`const ${e.var.var} = ${val}`));
const unparseAppExp = (e: AppExp): Result<string> =>
    bind(mapResult(l2ToJS, e.rands),
        rands =>
            isPrimOp(e.rator) ?
                ['+', '-', '*', '/', '<', '>', 'and', 'or'].includes(e.rator.op) ? makeOk(`(${rands.join(` ${e.rator.op} `)})`) :
                    ['=', 'eq?'].includes(e.rator.op) ? makeOk(`(${rands[0]} === ${rands[1]})`) :
                        'not' === e.rator.op ? makeOk(`(!${rands.join(' ')})`) :
                            ['number?', 'boolean?'].includes(e.rator.op) ? unparseTypeCheckers(e.rator.op, rands[0]) :
                                makeFailure(`NEVER!`) :
                bind(l2ToJS(e.rator), rator => makeOk(`${rator}(${rands})`)));

const isTypeCheckers = (rator: PrimOp): boolean =>
    ['number?', 'boolean?'].includes(rator.op)

const unparseTypeCheckersDecl = (op: string): Result<string> =>
    op === 'number?' ?
        makeOk(`((x) => typeof(x) === 'number')`) :
        op === 'boolean?' ?
            makeOk(`((x) => typeof(x) === 'boolean')`) :
            makeFailure('Invalid');

const unparseTypeCheckers = (op: string, arg: string): Result<string> =>
    op === 'number?' ?
        makeOk(`((${arg}) => typeof(${arg}) === 'number')(${arg})`) :
        op === 'boolean?' ?
            makeOk(`((${arg}) => typeof(${arg}) === 'boolean')(${arg})`) :
            makeFailure('Invalid');

const valueToJSString = (val: Value): string =>
    isNumber(val) ? val.toString() :
        val === '#t' ? 'true' :
            val === '#f' ? 'false' :
                isString(val) ? `"${val}"` : `Nope`