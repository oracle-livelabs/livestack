import { useEffect, useRef } from 'react';
import * as d3 from 'd3';

const colors = { design: '#d6f35a', requirement: '#78b6bb', document: '#eda968' };

export default function RequirementGraph({ data, onChoose }) {
  const surface = useRef(null);
  const reset = useRef(null);
  const choose = useRef(onChoose);
  choose.current = onChoose;

  useEffect(() => {
    const width = 800;
    const height = 390;
    const root = { id: 'design:' + data.root.design_id, key: data.root.design_id, label: data.root.design_name, kind: 'design' };
    const requirements = data.direct.map(row => ({
      id: 'requirement:' + row.target_id, key: row.target_id, label: row.target_name, kind: 'requirement',
    }));
    const documents = [...new Map(data.evidence.map(row => [row.target_id, {
      id: 'document:' + row.target_id, key: row.target_id, label: row.target_name, kind: 'document',
    }])).values()];
    const nodes = [root, ...requirements, ...documents];
    const links = [
      ...requirements.map(node => ({ source: root.id, target: node.id, label: 'Requires' })),
      ...data.evidence.map(row => ({ source: 'requirement:' + row.source_id, target: 'document:' + row.target_id, label: 'Cites' })),
    ];
    const svg = d3.select(surface.current).attr('viewBox', `0 0 ${width} ${height}`);
    const group = svg.append('g');
    const zoom = d3.zoom().extent([[0, 0], [width, height]]).scaleExtent([0.5, 3])
      .on('zoom', event => group.attr('transform', event.transform));
    svg.call(zoom);
    reset.current = () => svg.call(zoom.transform, d3.zoomIdentity);

    const simulation = d3.forceSimulation(nodes)
      .force('link', d3.forceLink(links).id(node => node.id).distance(135))
      .force('charge', d3.forceManyBody().strength(-500))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('collision', d3.forceCollide(34));

    const edges = group.selectAll('line').data(links).join('line')
      .attr('stroke', '#658481').attr('stroke-width', 2);
    edges.append('title').text(edge => edge.label);
    const vertices = group.selectAll('g').data(nodes).join('g')
      .attr('class', 'requirement-node').attr('role', 'button').attr('tabindex', 0)
      .attr('aria-label', node => node.label)
      .on('click', (event, node) => { if (!event.defaultPrevented) choose.current(node); })
      .on('keydown', (event, node) => {
        if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); choose.current(node); }
      })
      .call(d3.drag()
        .on('start', (event, node) => {
          if (!event.active) simulation.alphaTarget(0.3).restart();
          node.fx = node.x;
          node.fy = node.y;
        })
        .on('drag', (event, node) => { node.fx = event.x; node.fy = event.y; })
        .on('end', (event, node) => {
          if (!event.active) simulation.alphaTarget(0);
          node.fx = null;
          node.fy = null;
        }));
    vertices.append('circle').attr('r', node => node.kind === 'design' ? 24 : 17)
      .attr('fill', node => colors[node.kind]).attr('stroke', '#182522').attr('stroke-width', 2);
    vertices.append('text').attr('text-anchor', 'middle').attr('y', 4)
      .attr('fill', '#132322').attr('font-size', 10).attr('font-weight', 700).text(node => node.key);
    vertices.append('title').text(node => node.label);

    simulation.on('tick', () => {
      for (const node of nodes) {
        node.x = Math.max(30, Math.min(width - 30, node.x));
        node.y = Math.max(30, Math.min(height - 30, node.y));
      }
      edges.attr('x1', edge => edge.source.x).attr('y1', edge => edge.source.y)
        .attr('x2', edge => edge.target.x).attr('y2', edge => edge.target.y);
      vertices.attr('transform', node => `translate(${node.x},${node.y})`);
    });
    return () => {
      simulation.stop();
      svg.on('.zoom', null).selectAll('*').remove();
      reset.current = null;
    };
  }, [data]);

  return <div className="requirement-network">
    <div className="controls">
      <button onClick={() => reset.current?.()}>Reset graph view</button>
      <small>Design · Requirements · Evidence</small>
    </div>
    <svg ref={surface} role="group" aria-label="Interactive design requirements and source documents" />
  </div>;
}
