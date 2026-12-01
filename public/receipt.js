(function (global) {
  function drawRoundedRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function formatDateDisplay(iso) {
    const dt = iso ? new Date(iso) : new Date();
    return dt.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  }

  async function downloadReceiptPng(order) {
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }

    const canvas = document.createElement('canvas');
    canvas.width = 900;
    canvas.height = 1160;
    const ctx = canvas.getContext('2d');

    // Outer background
    ctx.fillStyle = '#edf5f1';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Receipt card container
    drawRoundedRect(ctx, 40, 40, 820, 1080, 24);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#cfe0d7';
    ctx.stroke();

    // Emerald Header Banner
    ctx.save();
    drawRoundedRect(ctx, 40, 40, 820, 210, 24);
    ctx.clip();
    ctx.fillStyle = '#01442c';
    ctx.fillRect(40, 40, 820, 210);
    ctx.restore();

    // Header: SKSSF in Cooper Black
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 54px "Cooper Black", "Cooper Std", Georgia, serif';
    ctx.fillText('SKSSF', 82, 114);

    ctx.fillStyle = '#f7ec59';
    ctx.font = '700 20px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText('PATTAKKARIMBU UNIT', 84, 146);

    ctx.fillStyle = '#ffffff';
    ctx.font = '700 26px "Baloo Chettan 2", "Noto Sans Malayalam", sans-serif';
    ctx.fillText('ഈത്തപ്പഴ അച്ചാർ ചലഞ്ച്', 82, 198);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.font = '700 16px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText('OFFICIAL PAYMENT RECEIPT', 82, 226);

    // PAID stamp
    ctx.save();
    ctx.translate(720, 128);
    ctx.rotate(-0.08);
    drawRoundedRect(ctx, -64, -26, 128, 52, 10);
    ctx.fillStyle = 'rgba(22, 163, 74, 0.16)';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#4ade80';
    ctx.stroke();
    ctx.fillStyle = '#86efac';
    ctx.font = '800 26px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAID', 0, 10);
    ctx.restore();
    ctx.textAlign = 'left';

    // Receipt Metadata Grid
    const metaStartY = 305;
    const drawMeta = (label, value, x, y) => {
      ctx.fillStyle = '#52655d';
      ctx.font = '700 15px "Plus Jakarta Sans", Arial, sans-serif';
      ctx.fillText(label.toUpperCase(), x, y);
      ctx.fillStyle = '#0f1f18';
      ctx.font = '700 21px "Plus Jakarta Sans", Arial, sans-serif';
      ctx.fillText(String(value || '—'), x, y + 30);
    };

    drawMeta('Receipt No.', order.receiptNumber, 82, metaStartY);
    drawMeta('Order ID', order.orderId, 470, metaStartY);
    drawMeta('Date & Time', formatDateDisplay(order.paidAt), 82, metaStartY + 84);
    drawMeta('Payment Mode', 'UPI (QR / App)', 470, metaStartY + 84);

    // Dashed divider
    ctx.beginPath();
    ctx.setLineDash([8, 6]);
    ctx.moveTo(82, 460);
    ctx.lineTo(818, 460);
    ctx.strokeStyle = '#cbd9d2';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.setLineDash([]);

    // Customer rows
    const drawRow = (label, value, y) => {
      ctx.fillStyle = '#52655d';
      ctx.font = '600 19px "Plus Jakarta Sans", Arial, sans-serif';
      ctx.fillText(label, 82, y);
      ctx.fillStyle = '#0f1f18';
      ctx.font = '700 20px "Plus Jakarta Sans", Arial, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(String(value || '—'), 818, y);
      ctx.textAlign = 'left';
    };

    drawRow('Customer Name', order.customerName, 510);
    drawRow('Mobile Number', order.phone, 554);
    drawRow('Place / Note', order.location || 'Pattakkarimbu Unit', 598);

    // Item Table Header
    ctx.fillStyle = '#f2f7f4';
    ctx.fillRect(82, 640, 736, 48);
    ctx.fillStyle = '#52655d';
    ctx.font = '700 16px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText('ITEM', 98, 670);
    ctx.fillText('QTY', 490, 670);
    ctx.fillText('RATE', 600, 670);
    ctx.textAlign = 'right';
    ctx.fillText('AMOUNT', 802, 670);
    ctx.textAlign = 'left';

    // Item Row
    ctx.fillStyle = '#0f1f18';
    ctx.font = '700 20px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText('Dates Pickle (500g Pack)', 98, 732);
    ctx.fillStyle = '#52655d';
    ctx.font = '600 17px "Noto Sans Malayalam", sans-serif';
    ctx.fillText('ഈത്തപ്പഴ അച്ചാർ', 98, 760);

    ctx.fillStyle = '#0f1f18';
    ctx.font = '700 20px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText(String(order.quantity), 500, 742);
    ctx.fillText(`₹${order.unitPrice || 200}`, 598, 742);
    ctx.textAlign = 'right';
    ctx.fillText(`₹${order.totalAmount}`, 802, 742);
    ctx.textAlign = 'left';

    // Total Bar
    drawRoundedRect(ctx, 82, 796, 736, 68, 12);
    ctx.fillStyle = '#e5f5ee';
    ctx.fill();
    ctx.fillStyle = '#013d27';
    ctx.font = '800 22px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText('TOTAL PAID', 106, 838);
    ctx.font = '800 30px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`₹${order.totalAmount}`, 796, 840);
    ctx.textAlign = 'left';

    // UPI Box
    drawRoundedRect(ctx, 82, 892, 736, 108, 12);
    ctx.fillStyle = '#f5f8fc';
    ctx.fill();
    ctx.strokeStyle = '#dce5f0';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#334155';
    ctx.font = '600 18px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText(`Paid To: ${order.payeeName} (${order.upiId})`, 106, 934);
    ctx.fillText(`UPI Ref / UTR: ${order.utr}`, 106, 970);

    // Footer
    ctx.textAlign = 'center';
    ctx.fillStyle = '#01442c';
    ctx.font = '700 18px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText('Thank you for supporting SKSSF Pattakkarimbu Unit!', 450, 1054);
    ctx.fillStyle = '#52655d';
    ctx.font = '600 16px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText('Helpline: +91 85901 84335  •  +91 62387 08829', 450, 1084);

    const dataUrl = canvas.toDataURL('image/png');
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `${order.receiptNumber || order.orderId || 'SKSSF-Receipt'}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  global.SKSSFReceipt = {
    downloadReceiptPng,
    formatDateDisplay,
  };
})(window);
