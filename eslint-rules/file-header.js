/**
 * file-header — ESLint rule that requires each file to open with a JSDoc block
 * describing it in prose. A block holding only tags, such as a lone `@type`,
 * does not count, because it tells a reader nothing about the file.
 */
const MIN_WORDS = 4;

const proseWordCount = (comment) =>
  comment.value
    .split('\n')
    .map((line) => line.replace(/^\s*\*+\s?/, '').trim())
    .filter((line) => !line.startsWith('@'))
    .join(' ')
    .split(/\s+/)
    .filter((word) => /[a-z]/i.test(word)).length;

export default {
  meta: {
    type: 'suggestion',
    docs: { description: 'Require a descriptive JSDoc header at the top of each file' },
    schema: [],
    messages: {
      missing:
        'Start the file with a /** ... */ header that says what the file does (see "Code comments" in CLAUDE.md).',
      noProse:
        'The file header needs a sentence describing the file, not only tags or a name.',
    },
  },
  create(context) {
    const { sourceCode } = context;

    return {
      Program(program) {
        const first = sourceCode.getAllComments().find((comment) => comment.type !== 'Shebang');
        const firstToken = sourceCode.ast.tokens[0];
        const isHeader =
          first?.type === 'Block' &&
          first.value.startsWith('*') &&
          (!firstToken || first.range[1] <= firstToken.range[0]);

        if (!isHeader) {
          context.report({ loc: { line: 1, column: 0 }, messageId: 'missing' });
        } else if (proseWordCount(first) < MIN_WORDS) {
          context.report({ node: program, loc: first.loc, messageId: 'noProse' });
        }
      },
    };
  },
};
