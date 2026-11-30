// Thin WebGL plumbing: compile a program once, keep its attribute and uniform locations, and give
// every chunk one vertex buffer. No library, no abstraction beyond what the game draws.

export function createProgram(gl, vertexSource, fragmentSource) {
  const compile = (type, source) => {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);
      throw new Error(`shader compile failed: ${log}`);
    }
    return shader;
  };
  const vs = compile(gl.VERTEX_SHADER, vertexSource);
  const fs = compile(gl.FRAGMENT_SHADER, fragmentSource);
  const program = gl.createProgram();
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(`program link failed: ${gl.getProgramInfoLog(program)}`);
  }
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  const uniforms = {};
  const attribs = {};
  return {
    program,
    use() { gl.useProgram(program); },
    attrib(name) {
      if (attribs[name] === undefined) attribs[name] = gl.getAttribLocation(program, name);
      return attribs[name];
    },
    uniform(name) {
      if (uniforms[name] === undefined) uniforms[name] = gl.getUniformLocation(program, name);
      return uniforms[name];
    },
  };
}

/** Upload one interleaved vertex array and remember its vertex count. */
export function createMesh(gl, data, count) {
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  return { buffer, count };
}

export function createQuad(gl) {
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  return buffer;
}

/** A dynamic vertex buffer that is rewritten each frame (entities, particles). */
export function createDynamic(gl) {
  const buffer = gl.createBuffer();
  return {
    buffer,
    upload(data) {
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
    },
  };
}
