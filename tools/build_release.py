"""Build the single-file plugin with compact translation tables."""

import argparse
import ast
import base64
import io
import json
import subprocess
import tokenize
import zlib
from pathlib import Path


def packed_table(node, spelling):
    """Keep English keys visible. Group UTF-8 values by locale for better compression."""
    rows = [ast.literal_eval(row) for row in node.value.values]
    columns = list(zip(*rows, strict=True))
    raw = json.dumps(columns, ensure_ascii=False, separators=(",", ":")).encode()
    payload = base64.b64encode(zlib.compress(raw, 9))
    decoded = json.loads(zlib.decompress(base64.b64decode(payload)))
    if list(zip(*decoded, strict=True)) != rows:
        raise ValueError("Translation round trip failed")
    keys = b"".join(b"    " + spelling(key) + b",\n" for key in node.value.keys)
    chunks = b"".join(b'    b"' + payload[i:i+500] + b'"\n' for i in range(0, len(payload), 500))
    return (node.targets[0].id.encode() + b" = dict(zip((\n" + keys
            + b"), zip(*json.loads(zlib.decompress(base64.b64decode(\n"
            + chunks + b")))), strict=True))\n")


def optimize(source):
    """Compact only embedded web resources and indentation in the generated file."""
    lines = source.splitlines(keepends=True)
    strings = []
    protected = set()
    for token in tokenize.tokenize(io.BytesIO(source).readline):
        if token.type != tokenize.STRING:
            continue
        protected.update(range(token.start[0] + 1, token.end[0] + 1))
        if "<style>" in token.string or "<script>\n{{translationScript}}" in token.string:
            strings.append(token.string)
    helper = Path(__file__).with_name("compact_web.cjs")
    replacements = json.loads(subprocess.check_output(
        ["node", str(helper)], input=json.dumps(strings).encode("utf-8")
    ))
    # Use the same substitutions in the expected syntax tree and in the output.
    expected = ast.parse(source)
    for original, compact in zip(strings, replacements, strict=True):
        before, after = ast.literal_eval(original), ast.literal_eval(compact)
        matches = [n for n in ast.walk(expected) if isinstance(n, ast.Constant) and n.value == before]
        if len(matches) != 1 or source.count(original.encode()) != 1:
            raise ValueError("Ambiguous embedded web resource")
        matches[0].value = after

    in_tables = False
    for i, line in enumerate(lines):
        if line.startswith(b"TRANSLATION_LOCALES ="):
            in_tables = True
        if line.startswith(b"@orca.plugin"):
            in_tables = False
        if not in_tables and i + 1 not in protected:
            spaces = len(line) - len(line.lstrip(b" "))
            lines[i] = b" " * (spaces // 4 * 2 + spaces % 4) + line[spaces:]
    result = b"".join(lines)
    for original, compact in zip(strings, replacements, strict=True):
        result = result.replace(original.encode(), compact.encode(), 1)
    if ast.dump(ast.parse(result)) != ast.dump(expected):
        raise ValueError("Optimizing indentation changed the Python syntax tree")
    return result


def build(source, *, pack=False, report=False):
    tree = ast.parse(source)
    lines = source.splitlines(keepends=True)
    tables = [
        node for node in tree.body
        if isinstance(node, ast.Assign)
        and isinstance(node.targets[0], ast.Name)
        and node.targets[0].id in {"CORE_MESSAGES", "EXTENDED_MESSAGES"}
    ]
    if len(tables) != 2:
        raise ValueError("Expected two message tables")

    def spelling(node):
        if node.lineno != node.end_lineno:
            raise ValueError("Expected a single-line message or translation")
        # Python AST column offsets count UTF-8 bytes.
        return lines[node.lineno - 1][node.col_offset:node.end_col_offset]

    plain_size = packed_size = 0
    for node in reversed(tables):
        compact = [lines[node.lineno - 1]]
        for key, row in zip(node.value.keys, node.value.values):
            values = b",".join(spelling(value) for value in row.elts)
            compact.append(b"    " + spelling(key) + b":(" + values + b",),\n")
        compact.append(lines[node.end_lineno - 1])
        plain_size += sum(map(len, compact))
        if pack or report:
            packed = packed_table(node, spelling)
            if node is tables[0]:
                packed = b"# Only localized strings are stored as compressed JSON.\nimport zlib\n" + packed
            packed_size += len(packed)
        lines[node.lineno - 1:node.end_lineno] = [packed] if pack else compact

    result = b"".join(lines)
    generated = ast.parse(result)
    if pack:
        # The two generated assignments and the zlib import are the only allowed changes.
        index = tree.body.index(tables[0])
        if ast.dump(generated.body.pop(index)) != ast.dump(ast.parse("import zlib").body[0]):
            raise ValueError("Unexpected translation loader")
        for node in tables:
            assignment = generated.body[tree.body.index(node)]
            if not isinstance(assignment, ast.Assign):
                raise ValueError("Missing packed table")
            assignment.value = node.value
    if ast.dump(generated) != ast.dump(tree):
        raise ValueError("Compact build changed the Python syntax tree")
    if report:
        rest = len(result) - (packed_size if pack else plain_size)
        for name, size in (("plain", plain_size), ("packed", packed_size)):
            print(f"{name}: tables={size} total={rest + size} headroom={1_000_000 - rest - size} bytes")
    return result


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("output", type=Path, nargs="?")
    parser.add_argument("--pack-translations", action="store_true", help="Use compressed JSON for localized text")
    parser.add_argument("--sizes", action="store_true", help="Compare both builds against 1,000,000 bytes")
    parser.add_argument("--optimized", action="store_true",
                        help="Pack translations and compact web resources and Python indentation")
    args = parser.parse_args()
    if not args.output and not args.sizes:
        parser.error("Specify an output file or --sizes")
    if args.output and args.source.resolve() == args.output.resolve():
        parser.error("Use separate source and output paths")
    source = args.source.read_text(encoding="utf-8").encode("utf-8")
    result = build(source, pack=args.pack_translations or args.optimized, report=args.sizes)
    if args.optimized:
        result = optimize(result)
        if args.sizes:
            print(f"optimized: total={len(result)} headroom={1_000_000 - len(result)} bytes")
    if args.output:
        args.output.write_bytes(result)
