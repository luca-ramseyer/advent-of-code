# Template / demo day. Not a real puzzle solution.
# Convention: part1(input) and part2(input) get the raw input as one string.
# print() output shows up in the run log. `async def` works too.


def part1(input: str):
    lines = input.strip().splitlines()
    print(f"hello from Python, got {len(lines)} lines")
    return len(lines)


def part2(input: str):
    return sum(len(line) for line in input.strip().splitlines())
