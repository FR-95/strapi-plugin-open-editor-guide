import pkg from '../../../package.json';

const info = () => ({
  getInfo() {
    return { version: pkg.version };
  },
});

export default info;
