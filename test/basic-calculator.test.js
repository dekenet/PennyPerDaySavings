const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const vm = require('node:vm');

const script = fs.readFileSync(require.resolve('../apps/calculators/basic-calculator/main.js'), 'utf8');

function calculator() {
  const handlers = {};
  const input = {
    value: '',
    selectionStart: 0,
    selectionEnd: 0,
    addEventListener: (name, handler) => { handlers[name] = handler; }
  };
  const output = {};
  const elements = { input, output, calculate: { addEventListener() {} } };
  vm.runInNewContext(script, {
    document: {
      'basic-calculator': { addEventListener() {} },
      getElementsByName: name => [elements[name]]
    }
  });
  function replace(text, start = input.selectionStart, end = input.selectionEnd) {
    input.value = input.value.slice(0, start) + text + input.value.slice(end);
    input.selectionStart = input.selectionEnd = start + text.length;
    handlers.input?.({});
  }
  return {
    press: (...keys) => keys.forEach(key => {
      if (key === 'Backspace') {
        replace('', input.selectionStart === input.selectionEnd
          ? Math.max(0, input.selectionStart - 1) : input.selectionStart);
      } else {
        replace(key);
      }
      handlers.keyup?.({ key });
    }),
    replace,
    input,
    output
  };
}

test('Backspace removes the final digit before removing its operator', () => {
  const { press, input, output } = calculator();
  press('1', '+', '1', 'Backspace');
  assert.strictEqual(input.value, '1+');
  assert.strictEqual(output.innerHTML, 1);

  press('2', '3', 'Backspace');
  assert.strictEqual(input.value, '1+2');
  assert.strictEqual(output.innerHTML, 3);

  press('Backspace', 'Backspace');
  assert.strictEqual(input.value, '1');
});

test('digits can still be entered after backspacing past the first digit', () => {
  const { press, input } = calculator();
  press('1', 'Backspace', 'Backspace');
  assert.strictEqual(input.value, '');

  press('2');
  assert.strictEqual(input.value, '2');
});

test('Backspace edits the operand at the cursor without moving it to the end', () => {
  const { replace, press, input, output } = calculator();
  replace('123 + 1');
  input.selectionStart = input.selectionEnd = 3;
  press('Backspace');
  assert.strictEqual(input.value, '12 + 1');
  assert.strictEqual(input.selectionStart, 2);
  assert.strictEqual(output.innerHTML, 13);

  press('4');
  assert.strictEqual(input.value, '124 + 1');
  assert.strictEqual(input.selectionStart, 3);
  assert.strictEqual(output.innerHTML, 125);
});

test('selection replacement and pasted expressions recalculate from the field', () => {
  const { replace, press, input, output } = calculator();
  replace('123 + 1');
  input.selectionStart = 0;
  input.selectionEnd = 3;
  press('2');
  assert.strictEqual(input.value, '2 + 1');
  assert.strictEqual(output.innerHTML, 3);

  replace('8 * 3 - 2 / 2', 0, input.value.length);
  assert.strictEqual(output.innerHTML, 11);
});

test('invalid text is preserved and reported until corrected', () => {
  const { replace, input, output } = calculator();
  replace('12x + 1');
  assert.strictEqual(input.value, '12x + 1');
  assert.strictEqual(output.innerHTML, 'Invalid expression.');

  replace('', 2, 3);
  assert.strictEqual(output.innerHTML, 13);
});

test('parentheses and brackets group operands and can be nested', () => {
  const { replace, input, output } = calculator();
  for (const [expression, result] of [
    ['2 * (3 + 4)', 14],
    ['2 * [3 + 4]', 14],
    ['(2 + 3) * [4 - (1 + 1)]', 10],
    ['[2 + 3 * 4] - 1', 19]
  ]) {
    replace(expression, 0, input.value.length);
    assert.strictEqual(output.innerHTML, result, expression);
  }
});

test('a grouped division keeps its fractional value as an operand', () => {
  const { replace, input, output } = calculator();
  for (const [expression, result] of [
    ['2 * [5 / 2]', 5],
    ['(5 / 2) * 2', 5],
    ['5 / 2 * 2', 4]
  ]) {
    replace(expression, 0, input.value.length);
    assert.strictEqual(output.innerHTML, result, expression);
  }
});

test('malformed groups are reported without rewriting the input', () => {
  const { replace, press, input, output } = calculator();
  for (const expression of ['(2 + 3]', '2 + 3)', '2 + []', '[2 +]', '2(3 + 4)', '(2) 3', '2 * [3 + 4']) {
    replace(expression, 0, input.value.length);
    assert.strictEqual(input.value, expression);
    assert.strictEqual(output.innerHTML, 'Invalid expression.', expression);
  }

  press(']');
  assert.strictEqual(output.innerHTML, 14);
});
