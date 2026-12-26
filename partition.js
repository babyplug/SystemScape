'use strict';

const Partition = (() => {
  const nodes = 'ABCDEF';
  const initial = Object.freeze({ groups: 'ABC/DEF', owners: 'ABE', ingress: 'C', rf: 3, r: 2, w: 2 });

  function invalid({ groups, owners, ingress, rf, r, w } = {}) {
    const bad = [];
    if (typeof groups !== 'string' || !/^[A-F]+(\/[A-F]+)*$/.test(groups) ||
        groups.split('/').join('').split('').sort().join('') !== nodes) bad.push('groups');
    if (typeof ingress !== 'string' || ingress.length !== 1 || !nodes.includes(ingress)) bad.push('ingress');
    if (!Number.isInteger(rf) || rf < 1 || rf > 8) bad.push('rf');
    if (typeof owners !== 'string' || !/^[A-F]+$/.test(owners) ||
        new Set(owners).size !== owners.length || owners.length > rf) bad.push('owners');
    for (const [key, value] of [['r', r], ['w', w]]) {
      if (!Number.isInteger(value) || value < 1 || value > rf) bad.push(key);
    }
    return bad;
  }

  function simulate(config) {
    const bad = invalid(config);
    if (bad.length) throw new RangeError('Invalid partition fields ' + bad.join(', '));
    const { groups, owners, ingress, rf, r, w } = config;
    // Each group is a clique. Every machine is live, even across the cut.
    const components = groups.split('/').map(group => {
      const reachable = [...group];
      const replicas = [...owners].filter(node => group.includes(node));
      const count = replicas.length;
      return {
        reachable, replicas,
        blocked: [...nodes].filter(node => !group.includes(node)),
        majority: Math.sign(2 * count - rf),
        read: count >= r, write: count >= w,
      };
    });
    const paths = [...nodes].map(node => {
      const component = components.find(group => group.reachable.includes(node));
      return {
        node, component, local: owners.includes(node),
        direct: component.reachable.filter(other => other !== node),
      };
    });
    return {
      components, paths, selected: paths.find(path => path.node === ingress),
      shortfall: rf - owners.length,
    };
  }
  return { initial, invalid, simulate };
})();
if (typeof module !== 'undefined') module.exports = Partition;
