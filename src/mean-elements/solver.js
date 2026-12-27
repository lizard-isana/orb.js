// 3x3 symmetric Jacobi eigensolver for the centered plane of orbit normals.
export function smallestDirection(matrix) {
  const vectors = [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1]
  ];
  for (let iteration = 0; iteration < 15; iteration++) {
    let p = 0,
      q = 1;
    for (const [i, j] of [
      [0, 2],
      [1, 2]
    ]) {
      if (Math.abs(matrix[i][j]) > Math.abs(matrix[p][q])) [p, q] = [i, j];
    }
    if (Math.abs(matrix[p][q]) < 1e-23) break;
    const theta = Math.atan2(2 * matrix[p][q], matrix[q][q] - matrix[p][p]) / 2;
    const c = Math.cos(theta),
      s = Math.sin(theta);
    function rotate(a, b, k) {
      const x = a[k],
        y = b[k];
      a[k] = c * x - s * y;
      b[k] = s * x + c * y;
    }
    for (let k = 0; k < 3; k++) {
      rotate(matrix[p], matrix[q], k);
      rotate(vectors[p], vectors[q], k);
    }
    for (const row of matrix) {
      const x = row[p],
        y = row[q];
      row[p] = c * x - s * y;
      row[q] = s * x + c * y;
    }
  }
  const [a, b, c] = [0, 1, 2].sort((i, j) => matrix[i][i] - matrix[j][j]);
  return { direction: vectors[a], spread: matrix[c][c], curvature: matrix[b][b], noise: matrix[a][a] };
}

function dot(a, b) {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += a[i] * b[i];
  return sum;
}

// Solve the scaled, damped normal equations by Cholesky decomposition.
function step(gram, rhs, lambda) {
  const n = rhs.length;
  const l = gram.map((row) => row.slice());
  const x = rhs.slice();
  for (let i = 0; i < n; i++) {
    l[i][i] += lambda;
    for (let j = 0; j <= i; j++) {
      for (let k = 0; k < j; k++) l[i][j] -= l[i][k] * l[j][k];
      if (i === j) l[i][j] = Math.sqrt(l[i][j]);
      else {
        l[i][j] /= l[j][j];
        x[i] -= l[i][j] * x[j];
      }
    }
    x[i] /= l[i][i];
  }
  for (let i = n - 1; i >= 0; i--) {
    for (let j = i + 1; j < n; j++) x[i] -= l[j][i] * x[j];
    x[i] /= l[i][i];
  }
  return x;
}

export function leastSquares(initial, residual, active, limit) {
  let x = initial,
    r = residual(x),
    cost = dot(r, r),
    lambda = 1e-4;
  let iterations = 0;
  while (iterations < limit) {
    if (cost < 1e-18 * r.length) return { x, r, iterations };
    // Central differences in parameters scaled to one complete fit arc.
    const columns = active.map((i) => {
      // A larger angular step resolves weak periapsis changes in nearly
      // circular orbits. Keep both eccentricity probes inside the ellipse.
      const h = i === 0 ? x[0] * 1e-6 : i === 1 ? Math.min(1e-6, (1 - Math.abs(x[1])) / 2) : 1e-4;
      const next = x.slice();
      next[i] += h;
      const plus = residual(next);
      next[i] = x[i] - h;
      const minus = residual(next);
      for (let j = 0; j < r.length; j++) plus[j] = (plus[j] - minus[j]) / (2 * h);
      return plus;
    });
    const scales = columns.map((col) => Math.max(1e-10, Math.sqrt(dot(col, col))));
    const gram = columns.map((col, i) =>
      columns.map((other, j) => dot(col, other) / (scales[i] * scales[j]))
    );
    const rhs = columns.map((col, i) => -dot(col, r) / scales[i]);
    while (iterations < limit) {
      iterations++;
      const delta = step(gram, rhs, lambda);
      const next = x.slice();
      active.forEach((k, i) => {
        next[k] += delta[i] / scales[i];
      });
      if (next[0] > 0 && Math.abs(next[1]) < 1) {
        const trial = residual(next);
        const score = dot(trial, trial);
        if (score <= cost) {
          const done = cost - score <= 1e-11 * cost;
          x = next;
          r = trial;
          cost = score;
          if (done) return { x, r, iterations };
          lambda = Math.max(1e-12, lambda / 5);
          break;
        }
      }
      lambda *= 10;
      if (lambda > 1e10) throw new RangeError('mean fit: no convergence');
    }
  }
  throw new RangeError('mean fit: no convergence within iteration budget');
}
