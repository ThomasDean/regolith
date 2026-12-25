"""Fits Hard's weights from the rows hedgerow-fit.ts prints, and prints them ready to paste."""
import sys
import numpy as np

NAMES = ['f1', 'f2', 'f3', 'now', 'h1', 'h2', 'h34', 'hrest', 'gain', 'draw', 'save', 'top', 'cover', 'hunger', 'lonely', 'gaps', 'demand']
d = np.loadtxt(sys.argv[1], delimiter=',')
x, f, y = d[:, 0] / 10, d[:, 1:-1], d[:, -1]
# each feature's weight changes smoothly over the year; the three constants soak up what no move changes
basis = np.stack([np.ones_like(x), x, x * x], 1)
A = np.concatenate([(f[:, :, None] * basis[:, None, :]).reshape(len(f), -1), basis], 1)
scale = A.std(0) + 1e-9; scale[-3] = 1
B = A / scale
w = np.linalg.solve(B.T @ B + np.eye(B.shape[1]) * len(B) * 2e-4, B.T @ y) / scale
print(f'// {len(y)} positions, explains {100 * (1 - np.var(y - A @ w) / np.var(y)):.0f}% of what was still to come', file=sys.stderr)
for k, n in enumerate(NAMES):
    print(f"  {n}: [{', '.join(f'{v:.3f}' for v in w[3 * k:3 * k + 3])}],")
