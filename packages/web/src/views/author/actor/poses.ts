import type { P } from './studio'

export type Chapter = 'hello' | 'work' | 'notes' | 'me' | 'contact'
// Coordinates relative to the pelvis. Each target describes a joint chain,
// not an angle for an entire limb. +Z points at the audience.
export type Side = {
  elbow: P
  wrist: P
  palm: P
  curl: number
  knee: P
  ankle: P
  boot: P
}
export type Pose = {
  left: Side
  right: Side
  lean: P
  look: P
  focus: P
  // Height, width and vertical centre of the shot, in model units
  frame: P
}
const seatedLeft: Side = {
  elbow: [-1.777, 0.81, 0.56],
  wrist: [-1.124, 0.834, 2.026],
  palm: [-0.45, 0.39, 0.33],
  curl: 0.59,
  knee: [-1.69, 0.16, 1.36],
  ankle: [0.144, -0.818, 2.16],
  boot: [0.194, 1.008, -0.34],
}
const seatedRight: Side = {
  elbow: [1.44, 0.777, 0.674],
  wrist: [1.779, 1.934, 1.086],
  palm: [-0.19, 0.28, 2.845],
  curl: -0.184,
  knee: [1.675, 0.214, 1.314],
  ankle: [-0.205, -0.895, 1.15],
  boot: [0.2, -1.18, 0.02],
}
export const poses: Record<Chapter, Pose> = {
  hello: {
    left: seatedLeft,
    right: seatedRight,
    lean: [-0.018, 0.085, 0.032],
    look: [0.015, -0.085, 0],
    focus: [0, 0, 0],
    frame: [6.99, 5.38, 1.559],
  },
  work: {
    lean: [0.036, -0.103, 0.027],
    look: [0.018, 0.013, 0],
    focus: [-0.22, -0.29, 0],
    frame: [7.37, 5, 1.258],
    left: {
      elbow: [-1.21, 0.81, 0.274],
      wrist: [-0.797, 0.814, 0.884],
      palm: [-0.394, 0.15, 1.317],
      curl: 0.65,
      knee: [-1.059, 0.121, 1.232],
      ankle: [-1.562, -1.445, 1.973],
      boot: [0.292, -0.357, -0.13],
    },
    right: {
      elbow: [1.414, 0.825, 0.224],
      wrist: [0.695, 0.862, 1.002],
      palm: [-0.382, -0.25, -1.377],
      curl: 0.563,
      knee: [0.343, 0.128, 1.431],
      ankle: [-0.581, -1.428, 2.127],
      boot: [0.372, -0.264, -0.433],
    },
  },
  notes: {
    lean: [0.048, 0.05, -0.035],
    look: [0.05, 0.011, 0],
    focus: [0.12, -0.984, 0],
    frame: [6.96, 5.15, 1.517],
    left: {
      ...seatedLeft,
      elbow: [-1.33, 0.581, 0.326],
      wrist: [-1.028, 0.908, 1.423],
      palm: [-0.477, 0, 1.804],
      curl: 0.65,
    },
    right: {
      ...seatedRight,
      elbow: [1.315, 0.531, 0.262],
      wrist: [1.049, 0.895, 1.442],
      palm: [-0.477, 0, -1.817],
      curl: 0.65,
    },
  },
  me: {
    lean: [-0.034, -0.103, 0.031],
    look: [0.011, 0.034, 0],
    focus: [0, 0, 0],
    frame: [8.64, 4.5, 0.85],
    left: {
      elbow: [-1.41, 1.26, 0.527],
      wrist: [-1.671, 2.152, 0.807],
      palm: [-0.171, 0.134, 2.878],
      curl: 0.14,
      knee: [-0.556, -1.474, 0.24],
      ankle: [-0.872, -2.923, 0.159],
      boot: [0.03, -0.38, 0],
    },
    right: {
      elbow: [1.263, 0.695, -0.17],
      wrist: [1.042, 0.065, 0.688],
      palm: [-0.114, 0.722, -0.121],
      curl: 0.64,
      knee: [0.492, -1.472, -0.06],
      ankle: [0.61, -2.945, -0.09],
      boot: [-0.08, 0.216, 0],
    },
  },
  contact: {
    lean: [-0.044, 0.032, -0.072],
    look: [-0.035, -0.053, 0],
    focus: [0, 0.24, 0],
    frame: [7.65, 6.158, 0.981],
    left: {
      elbow: [-1.144, 0.773, 0.453],
      wrist: [-0.852, 0.191, 1.214],
      palm: [-0.048, 0.252, 0.049],
      curl: 0.47,
      knee: [-1.306, 0.254, 1.006],
      ankle: [-1.987, -0.345, 1.999],
      boot: [0.605, -0.564, -0.46],
    },
    right: {
      elbow: [1.46, 1.941, 0.376],
      wrist: [1.884, 2.917, 0.43],
      palm: [-0.01, 0, 3.318],
      curl: 0.091,
      knee: [0.818, 0.153, 1.431],
      ankle: [0.569, -1.768, 1.968],
      boot: [0.242, -0.267, -0.15],
    },
  },
}
