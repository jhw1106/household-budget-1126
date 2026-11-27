// HomeLedger charts: small inline-SVG builders, no library.
// One job: turn numbers into readable SVG (a spending donut, a grouped
// monthly bar chart, and a horizontal budget bar). Pure functions — they
// take data in and return an SVG string, so any view can use them.

(function () {
  'use strict';

  function polar(cx, cy, r, angleDeg) {
    var a = ((angleDeg - 90) * Math.PI) / 180;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  }

  function arcPath(cx, cy, rInner, rOuter, startAngle, endAngle) {
    var large = endAngle - startAngle > 180 ? 1 : 0;
    var p1 = polar(cx, cy, rOuter, startAngle);
    var p2 = polar(cx, cy, rOuter, endAngle);
    var p3 = polar(cx, cy, rInner, endAngle);
    var p4 = polar(cx, cy, rInner, startAngle);
    return (
      'M ' + p1[0].toFixed(2) + ' ' + p1[1].toFixed(2) +
      ' A ' + rOuter + ' ' + rOuter + ' 0 ' + large + ' 1 ' + p2[0].toFixed(2) + ' ' + p2[1].toFixed(2) +
      ' L ' + p3[0].toFixed(2) + ' ' + p3[1].toFixed(2) +
      ' A ' + rInner + ' ' + rInner + ' 0 ' + large + ' 0 ' + p4[0].toFixed(2) + ' ' + p4[1].toFixed(2) +
      ' Z'
    );
  }

  // parts: [{ label, value, color }]. Draws a donut with a hole for a centre
  // label, plus a legend underneath. Returns an SVG string.
  function donut(parts, opts) {
    var size = (opts && opts.size) || 220;
    var cx = size / 2;
    var cy = size / 2;
    var rOuter = size / 2 - 6;
    var rInner = rOuter * 0.62;
    var total = 0;
    parts.forEach(function (p) { total += p.value; });
    var svg = '<svg viewBox="0 0 ' + size + ' ' + size + '" role="img" aria-label="Spending by category chart">';
    if (total <= 0) {
      svg += '<circle cx="' + cx + '" cy="' + cy + '" r="' + rOuter + '" fill="#e8e2d4"/>';
      svg += '<text x="' + cx + '" y="' + (cy - 4) + '" text-anchor="middle" font-size="15" fill="#5a6b7a">No spending</text>';
      svg += '<text x="' + cx + '" y="' + (cy + 16) + '" text-anchor="middle" font-size="12" fill="#5a6b7a">yet this month</text>';
    } else {
      var angle = 0;
      parts.forEach(function (p) {
        if (p.value <= 0) return;
        var sweep = (p.value / total) * 360;
        if (sweep >= 359.9) {
          svg += '<circle cx="' + cx + '" cy="' + cy + '" r="' + ((rOuter + rInner) / 2) + '" fill="' + p.color + '" stroke="#f7f3ea" stroke-width="' + (rOuter - rInner) + '"/>';
        } else {
          svg += '<path d="' + arcPath(cx, cy, rInner, rOuter, angle, angle + sweep) + '" fill="' + p.color + '"/>';
        }
        angle += sweep;
      });
      svg += '<text x="' + cx + '" y="' + (cy - 2) + '" text-anchor="middle" font-size="13" fill="#5a6b7a">Spent</text>';
      svg += '<text x="' + cx + '" y="' + (cy + 18) + '" text-anchor="middle" font-size="17" font-weight="700" fill="#22302a">' + window.HL.fmt(total) + '</text>';
    }
    svg += '</svg>';
    return svg;
  }

  // groups: [{ label, income, spent }]. Draws paired bars per month.
  function monthlyBars(groups, opts) {
    var width = (opts && opts.width) || 560;
    var height = (opts && opts.height) || 240;
    var padL = 52;
    var padB = 28;
    var padT = 12;
    var max = 0;
    groups.forEach(function (g) {
      max = Math.max(max, g.income, g.spent);
    });
    max = Math.ceil(max / 1000) * 1000 || 1000;
    var plotW = width - padL - 12;
    var plotH = height - padT - padB;
    var slot = plotW / groups.length;
    var barW = Math.min(34, slot / 3.4);
    var svg = '<svg viewBox="0 0 ' + width + ' ' + height + '" role="img" aria-label="Income versus spending by month">';
    var gridSteps = 4;
    for (var i = 0; i <= gridSteps; i++) {
      var v = (max / gridSteps) * i;
      var y = padT + plotH - (v / max) * plotH;
      svg += '<line x1="' + padL + '" y1="' + y.toFixed(1) + '" x2="' + (width - 12) + '" y2="' + y.toFixed(1) + '" stroke="#e3dcc9" stroke-width="1"/>';
      svg += '<text x="' + (padL - 6) + '" y="' + (y + 4).toFixed(1) + '" text-anchor="end" font-size="11" fill="#5a6b7a">$' + (v / 1000) + 'k</text>';
    }
    groups.forEach(function (g, gi) {
      var cx = padL + slot * gi + slot / 2;
      var hInc = (g.income / max) * plotH;
      var hSp = (g.spent / max) * plotH;
      svg += '<rect x="' + (cx - barW - 3).toFixed(1) + '" y="' + (padT + plotH - hInc).toFixed(1) + '" width="' + barW + '" height="' + hInc.toFixed(1) + '" rx="3" fill="#1d4a38"/>';
      svg += '<rect x="' + (cx + 3).toFixed(1) + '" y="' + (padT + plotH - hSp).toFixed(1) + '" width="' + barW + '" height="' + hSp.toFixed(1) + '" rx="3" fill="#c65d3b"/>';
      svg += '<text x="' + cx.toFixed(1) + '" y="' + (height - 8) + '" text-anchor="middle" font-size="12" fill="#22302a">' + g.label + '</text>';
    });
    svg += '<g font-size="12" fill="#5a6b7a"><rect x="' + padL + '" y="0" width="10" height="10" fill="#1d4a38"/><text x="' + (padL + 14) + '" y="10">Income</text>';
    svg += '<rect x="' + (padL + 76) + '" y="0" width="10" height="10" fill="#c65d3b"/><text x="' + (padL + 90) + '" y="10">Spent</text></g>';
    svg += '</svg>';
    return svg;
  }

  // One horizontal bar: value against a plan, with an over-plan colour flip.
  function budgetBar(spent, planned, color) {
    var pct = planned > 0 ? Math.min(100, (spent / planned) * 100) : 0;
    var over = spent > planned;
    var fill = over ? '#b3381e' : color;
    return (
      '<div class="bar" role="img" aria-label="' + window.HL.fmt(spent) + ' of ' + window.HL.fmt(planned) + ' planned">' +
      '<div class="bar-fill" style="width:' + pct.toFixed(1) + '%;background:' + fill + '"></div>' +
      '</div>'
    );
  }

  window.HLCharts = {
    donut: donut,
    monthlyBars: monthlyBars,
    budgetBar: budgetBar,
  };
})();
