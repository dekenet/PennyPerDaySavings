var BasicCalculator = function(){
    const _this = document['basic-calculator'];
    const _input = document.getElementsByName('input')[0];
    const _output = document.getElementsByName('output')[0];
    const _calculate = document.getElementsByName('calculate')[0];
    const run = (n1, n2, op) => {
        switch (op) {
            case '+': return n1 + n2;
            case '-': return n1 - n2;
            case '*': return n1 * n2;
            case '/': return n1 / n2;
            default: throw new Error('Unsupported Operand.');
        }
    };
    const evaluate = expression => {
        const newGroup = close => ({ close, value: '', left: 0, op: '' });
        const parents = [];
        let group = newGroup('');
        const addOperand = operand => {
            const number = typeof operand === 'number' ? operand : parseInt(operand, 10) || 0;
            if (group.op) {
                group.value = run(group.left, number, group.op);
                // Keep legacy integer coercion between operations at the same level.
                group.left = parseInt(group.value, 10) || 0;
                group.op = '';
            } else {
                group.value = operand;
                group.left = number;
            }
        };

        for (const [token] of expression.matchAll(/\d+|\S/g)) {
            if ('+-*/'.includes(token)) {
                if (group.op) addOperand('');
                group.op = token;
            } else if (token === ')' || token === ']') {
                if (token !== group.close || group.value === '' || group.op) return null;
                const operand = group.value;
                group = parents.pop();
                addOperand(operand);
            } else {
                if (group.value !== '' && !group.op) return null;
                if (token === '(' || token === '[') {
                    parents.push(group);
                    group = newGroup(token === '(' ? ')' : ']');
                } else if (/^\d+$/.test(token)) {
                    addOperand(token);
                } else {
                    return null;
                }
            }
        }
        if (parents.length) return null;
        if (group.op) addOperand('');
        return group.value;
    };
    const calculate = () => {
        const result = evaluate(_input.value);
        _output.innerHTML = result === null ? 'Invalid expression.' : result;
    };
    _this.addEventListener('submit', e => { e.preventDefault(); return false; });
    _input.addEventListener('input', calculate);
    _calculate.addEventListener('click', calculate);
    return {
        calculate,
        input: calculate
    }
}();