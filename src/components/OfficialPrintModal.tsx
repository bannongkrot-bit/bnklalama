import React, { useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';
import { CheckCircle2, Download, Loader2, Printer, X } from 'lucide-react';
import { LeaveRecord, SCHOOL_INFO, SignatureStore, StaffUser } from '../types';
import {
  buildPersonSummaryRows,
  findPreviousLeaveForUser,
  formatCountAndDays,
  formatFiscalYearRangeThai,
  formatNumberClean,
  formatParenCountDaysOrBlank,
  formatShortThaiDate,
  formatThaiDateParts,
  getCurrentFiscalYearBE,
  getFiscalYearBE,
  getTodayIsoDate,
  isActiveLeaveStatus,
  isLeaveInFiscalYear,
  isPendingLeaveStatus,
  isSameUserLeave,
  toSafeNumber,
} from '../utils/dateAndStats';

interface OfficialPrintModalProps {
  mode: 'single' | 'summary';
  record?: LeaveRecord | null;
  users: StaffUser[];
  leaves: LeaveRecord[];
  signatures: SignatureStore;
  schoolLogoUrl?: string;
  fiscalYearBE?: number;
  onClose: () => void;
}

export const OfficialPrintModal: React.FC<OfficialPrintModalProps> = ({
  mode,
  record,
  users,
  leaves,
  signatures,
  schoolLogoUrl,
  fiscalYearBE,
  onClose,
}) => {
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const [exporting, setExporting] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'info' | 'err'; text: string } | null>(null);
  const activeLogo = schoolLogoUrl || SCHOOL_INFO.logoImage;

  const showNotice = (type: 'ok' | 'info' | 'err', text: string) => {
    setNotice({ type, text });
    window.setTimeout(() => {
      setNotice((prev) => (prev?.text === text ? null : prev));
    }, 4500);
  };

  const getSuggestedFilename = () => {
    if (mode === 'single' && record) {
      const safeId = (record.id || 'draft').replace(/[^a-zA-Z0-9ก-๙_-]/g, '_');
      return `ใบลา_${safeId}_${getTodayIsoDate()}.pdf`;
    }
    const summaryFy = fiscalYearBE ?? getCurrentFiscalYearBE();
    return `รายงานสรุปการลา_ปีงบประมาณ_${summaryFy}_${getTodayIsoDate()}.pdf`;
  };

  const captureSheetAsPng = async (node: HTMLElement): Promise<string> => {
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }

    const baseOptions = {
      backgroundColor: '#ffffff',
      pixelRatio: 2.2,
      cacheBust: false,
      width: node.scrollWidth,
      height: node.scrollHeight,
      style: {
        transform: 'none',
        margin: '0',
      },
    };

    try {
      return await toPng(node, baseOptions);
    } catch {
      // Fallback when cross-origin Google Font CSS blocks font embedding in canvas
      return await toPng(node, { ...baseOptions, skipFonts: true });
    }
  };

  const handleSavePdf = async () => {
    const node = sheetRef.current;
    if (!node || exporting) return;

    setExporting(true);
    setNotice(null);

    // Temporarily force crisp A4 capture width so mobile viewports also export cleanly
    const prevWidth = node.style.width;
    const prevMaxWidth = node.style.maxWidth;
    const prevPadding = node.style.padding;
    node.style.width = '794px';
    node.style.maxWidth = '794px';
    node.style.padding = '36px 44px';

    try {
      // Let layout settle before capture
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

      const imgData = await captureSheetAsPng(node);

      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Image load failed'));
        img.src = imgData;
      });

      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      const pageWidth = pdf.internal.pageSize.getWidth(); // 210mm
      const pageHeight = pdf.internal.pageSize.getHeight(); // 297mm
      const margin = 6; // mm
      const printableWidth = pageWidth - margin * 2;
      const printableHeight = pageHeight - margin * 2;

      const imgHeightMm = (img.height * printableWidth) / img.width;

      if (imgHeightMm <= printableHeight) {
        pdf.addImage(imgData, 'PNG', margin, margin, printableWidth, imgHeightMm, undefined, 'FAST');
      } else {
        // Multi-page slicing for long summary tables
        let heightLeft = imgHeightMm;
        let positionY = margin;
        pdf.addImage(imgData, 'PNG', margin, positionY, printableWidth, imgHeightMm, undefined, 'FAST');
        heightLeft -= printableHeight;

        while (heightLeft > 1) {
          positionY = heightLeft - imgHeightMm + margin;
          pdf.addPage();
          pdf.addImage(imgData, 'PNG', margin, positionY, printableWidth, imgHeightMm, undefined, 'FAST');
          heightLeft -= printableHeight;
        }
      }

      pdf.save(getSuggestedFilename());
      showNotice('ok', 'ดาวน์โหลดไฟล์ PDF เรียบร้อยแล้ว');
    } catch {
      showNotice('err', 'ไม่สามารถสร้างไฟล์ PDF ได้ กรุณาลองกดปุ่ม "พิมพ์เอกสาร" แทน');
    } finally {
      node.style.width = prevWidth;
      node.style.maxWidth = prevMaxWidth;
      node.style.padding = prevPadding;
      setExporting(false);
    }
  };

  const handlePrint = () => {
    try {
      const insideIframe = window.self !== window.top;
      window.print();
      if (insideIframe) {
        showNotice(
          'info',
          'หากหน้าต่างพิมพ์ไม่เปิดในกรอบแสดงตัวอย่าง กรุณากดปุ่ม "บันทึกเป็น PDF" เพื่อดาวน์โหลดไฟล์ทันที'
        );
      }
    } catch {
      showNotice('info', 'เบราว์เซอร์จำกัดการสั่งพิมพ์ในหน้านี้ กรุณากดปุ่ม "บันทึกเป็น PDF" แทน');
    }
  };

  const renderSingleLeaveSheet = (rec: LeaveRecord) => {
    const userId = rec.userId;
    const requesterSig =
      rec.requesterSignature ||
      signatures.leaves[rec.id]?.requesterSignature ||
      signatures.users[userId] ||
      '';
    const hrReviewerSig =
      rec.hrReviewerSignature ||
      signatures.leaves[rec.id]?.hrReviewerSignature ||
      (rec.hrReviewedAt && rec.status !== 'ส่งกลับแก้ไข' ? signatures.hrReviewer : '');
    const approverSig =
      rec.approverSignature ||
      signatures.leaves[rec.id]?.approverSignature ||
      (rec.status === 'อนุมัติแล้ว' ? signatures.approver : '');

    const docDateSource = rec.submittedDate || getTodayIsoDate();
    const dateParts = formatThaiDateParts(docDateSource);
    const signDateText =
      formatShortThaiDate(docDateSource) || `${dateParts.day} ${dateParts.month} ${dateParts.year}`;
    const hrSignDateText = rec.hrReviewedAt
      ? formatShortThaiDate(rec.hrReviewedAt) || signDateText
      : signDateText;

    const leaveType = rec.leaveType || 'ลาป่วย';
    const isSick = leaveType.includes('ป่วย');
    const isPersonal = leaveType.includes('กิจ');
    const isMaternity = leaveType.includes('คลอด');
    const shortType = isSick
      ? 'ป่วย'
      : isPersonal
      ? 'กิจส่วนตัว'
      : isMaternity
      ? 'คลอดบุตร'
      : leaveType;

    const isSubmittedRecord = Boolean(rec.id);
    const includeCurrentInStats = isSubmittedRecord || Boolean(rec.includeCurrentInStats);

    const docFy = getFiscalYearBE(rec.startDate || rec.submittedDate || getTodayIsoDate());
    const targetUser = { id: rec.userId, name: rec.userName };
    const userLeaves = leaves.filter(
      (l) =>
        isSameUserLeave(l, targetUser) &&
        isActiveLeaveStatus(l.status) &&
        isLeaveInFiscalYear(l, docFy)
    );
    const previousLeaves = userLeaves.filter((l) => String(l.id) !== String(rec.id || ''));
    const fallbackLast = findPreviousLeaveForUser(leaves, targetUser, rec.id, leaveType, docFy);

    const lastLeaveTypeStr = rec.lastLeaveType || fallbackLast?.leaveType || '';
    const lastLeaveStart = rec.lastLeaveStartDate || fallbackLast?.startDate || '';
    const lastLeaveEnd = rec.lastLeaveEndDate || fallbackLast?.endDate || '';
    const rawLastDays =
      rec.lastLeaveDays !== '' && rec.lastLeaveDays !== undefined
        ? rec.lastLeaveDays
        : fallbackLast?.days ?? '';
    const lastLeaveDaysVal = rawLastDays !== '' ? formatNumberClean(rawLastDays) : '0';

    const lastIsSick = lastLeaveTypeStr.includes('ป่วย');
    const lastIsPersonal = lastLeaveTypeStr.includes('กิจ');
    const lastIsMaternity = lastLeaveTypeStr.includes('คลอด');

    const statRows = [
      { label: 'ป่วย', match: (t: string) => t.includes('ป่วย') },
      { label: 'กิจส่วนตัว', match: (t: string) => t.includes('กิจ') },
      { label: 'คลอดบุตร', match: (t: string) => t.includes('คลอด') },
    ].map((row) => {
      const prevMatched = previousLeaves.filter((l) => row.match(l.leaveType));
      const prevCount = prevMatched.length;
      const prevDays = prevMatched.reduce((s, x) => s + toSafeNumber(x.days), 0);

      const isCurrentType = includeCurrentInStats && row.match(leaveType);
      const curCount = isCurrentType ? 1 : 0;
      const curDays = isCurrentType ? toSafeNumber(rec.days) : 0;

      const pendingMatched = userLeaves.filter(
        (l) => row.match(l.leaveType) && isPendingLeaveStatus(l.status)
      );
      const pendingCount = pendingMatched.length;
      const pendingDays = pendingMatched.reduce((s, x) => s + toSafeNumber(x.days), 0);

      return {
        label: row.label,
        prev: formatParenCountDaysOrBlank(prevCount, prevDays),
        cur: formatParenCountDaysOrBlank(curCount, curDays),
        pending: formatParenCountDaysOrBlank(pendingCount, pendingDays),
        total: formatParenCountDaysOrBlank(prevCount + curCount, prevDays + curDays),
      };
    });

    const renderSigSlot = (dataUrl: string) => {
      if (!dataUrl) {
        return <span className="official-fill" style={{ minWidth: '140px' }} />;
      }
      return (
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'flex-end',
            justifyContent: 'center',
            borderBottom: '1px dotted #1f2937',
            minWidth: '140px',
            height: '44px',
            verticalAlign: 'bottom',
            padding: '0 8px',
          }}
        >
          <img
            src={dataUrl}
            alt="ลายเซ็น"
            style={{ maxHeight: '42px', maxWidth: '130px', objectFit: 'contain', display: 'block' }}
          />
        </span>
      );
    };

    return (
      <div
        ref={sheetRef}
        className="official-sheet p-5 sm:p-9 mx-auto"
        style={{ backgroundColor: '#ffffff', color: '#111827', maxWidth: '794px' }}
      >
        <div style={{ textAlign: 'center', marginBottom: '16px' }}>
          <img
            src={activeLogo}
            alt={`ตรา${SCHOOL_INFO.name}`}
            referrerPolicy="no-referrer"
            style={{
              width: '68px',
              height: '68px',
              objectFit: 'contain',
              display: 'block',
              margin: '0 auto 6px',
            }}
          />
          <div
            style={{
              fontSize: '20px',
              fontWeight: 700,
              color: '#111827',
            }}
          >
            แบบใบลาป่วย ลาคลอดบุตร ลากิจส่วนตัว
          </div>
          <div style={{ fontSize: '13.5px', color: '#4b5563', marginTop: '2px' }}>
            {SCHOOL_INFO.name} · {SCHOOL_INFO.district}
          </div>
        </div>

        {/* Top right place & date */}
        <div style={{ marginLeft: 'auto', width: 'fit-content', textAlign: 'right', marginBottom: '14px' }}>
          <div style={{ marginBottom: '4px' }}>
            เขียนที่ <span className="official-fill" style={{ minWidth: '175px' }}>{SCHOOL_INFO.affiliation}</span>
          </div>
          <div>
            วันที่ <span className="official-fill" style={{ minWidth: '42px' }}>{dateParts.day}</span>{' '}
            เดือน <span className="official-fill" style={{ minWidth: '92px' }}>{dateParts.month}</span>{' '}
            พ.ศ. <span className="official-fill" style={{ minWidth: '58px' }}>{dateParts.year}</span>
          </div>
        </div>

        <div style={{ marginBottom: '4px' }}>
          <strong>เรื่อง</strong> ขออนุญาตลา{' '}
          <span className="official-fill" style={{ minWidth: '200px' }}>{shortType}</span>
        </div>
        <div style={{ marginBottom: '12px' }}>
          <strong>เรียน</strong> {SCHOOL_INFO.directorTitle}
        </div>

        <div style={{ marginBottom: '6px', display: 'flex', flexWrap: 'wrap', gap: '4px 16px' }}>
          <span>
            ข้าพเจ้า <span className="official-fill" style={{ minWidth: '220px' }}>{rec.userName}</span>
          </span>
          <span>
            ตำแหน่ง <span className="official-fill" style={{ minWidth: '180px' }}>{rec.position}</span>
          </span>
        </div>
        <div style={{ marginBottom: '8px' }}>
          สังกัด <span className="official-fill" style={{ minWidth: '260px' }}>{SCHOOL_INFO.affiliation}</span>
        </div>

        {/* Checkboxes + reason */}
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', gap: '12px', marginBottom: '8px' }}>
          <span>ขอลา</span>
          <div style={{ lineHeight: 1.65 }}>
            <div>
              <span className="official-box">{isSick ? '✓' : ''}</span> ป่วย
            </div>
            <div>
              <span className="official-box">{isPersonal ? '✓' : ''}</span> กิจส่วนตัว
            </div>
            <div>
              <span className="official-box">{isMaternity ? '✓' : ''}</span> คลอดบุตร
            </div>
          </div>
          <div style={{ flex: 1, minWidth: '220px' }}>
            เนื่องจาก <span className="official-fill" style={{ minWidth: '220px' }}>{rec.reason}</span>
          </div>
        </div>

        <div style={{ marginBottom: '6px' }}>
          ตั้งแต่วันที่{' '}
          <span className="official-fill" style={{ minWidth: '125px' }}>
            {formatShortThaiDate(rec.startDate)}
          </span>{' '}
          ถึงวันที่{' '}
          <span className="official-fill" style={{ minWidth: '125px' }}>
            {formatShortThaiDate(rec.endDate)}
          </span>{' '}
          มีกำหนด <span className="official-fill" style={{ minWidth: '54px' }}>{formatNumberClean(rec.days)}</span> วัน
        </div>

        <div style={{ marginBottom: '6px' }}>
          ข้าพเจ้าได้ลา{' '}
          <span style={{ marginRight: '10px' }}>
            <span className="official-box">{lastIsSick ? '✓' : ''}</span> ป่วย
          </span>
          <span style={{ marginRight: '10px' }}>
            <span className="official-box">{lastIsPersonal ? '✓' : ''}</span> กิจส่วนตัว
          </span>
          <span style={{ marginRight: '10px' }}>
            <span className="official-box">{lastIsMaternity ? '✓' : ''}</span> คลอดบุตร
          </span>
          ครั้งสุดท้ายตั้งแต่วันที่{' '}
          <span className="official-fill" style={{ minWidth: '115px' }}>
            {formatShortThaiDate(lastLeaveStart) || '-'}
          </span>
        </div>

        <div style={{ marginBottom: '12px' }}>
          ถึงวันที่{' '}
          <span className="official-fill" style={{ minWidth: '115px' }}>
            {formatShortThaiDate(lastLeaveEnd) || '-'}
          </span>{' '}
          มีกำหนด <span className="official-fill" style={{ minWidth: '46px' }}>{lastLeaveDaysVal}</span> วัน
          ในระหว่างลาจะติดต่อข้าพเจ้าได้ที่ <span className="official-fill" style={{ minWidth: '110px' }} />{' '}
          หมายเลขโทรศัพท์ <span className="official-fill" style={{ minWidth: '120px' }}>{rec.contact}</span>
        </div>

        <div style={{ textAlign: 'center', marginTop: '16px', marginBottom: '6px' }}>ขอแสดงความนับถือ</div>
        <div style={{ textAlign: 'center', marginBottom: '22px' }}>
          <div style={{ marginBottom: '4px' }}>(ลงชื่อ) {renderSigSlot(requesterSig)}</div>
          <div>
            ( <span className="official-fill" style={{ minWidth: '180px' }}>{rec.userName}</span> )
          </div>
        </div>

        {/* Bottom 2-column official verification & director order */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            gap: '24px',
            paddingTop: '14px',
            borderTop: '1px solid #d1d5db',
          }}
        >
          <div>
            <div style={{ textAlign: 'center', fontWeight: 700, marginBottom: '8px' }}>
              สถิติการลาในปีงบประมาณ {docFy} (ครั้ง (วัน))
            </div>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
              <thead>
                <tr>
                  <th style={{ border: '1px solid #1f2937', padding: '5px', backgroundColor: '#f3f4f6' }}>
                    ประเภท<br />ลา
                  </th>
                  <th style={{ border: '1px solid #1f2937', padding: '5px', backgroundColor: '#f3f4f6' }}>
                    ลามาแล้ว<br />ครั้ง (วัน)
                  </th>
                  <th style={{ border: '1px solid #1f2937', padding: '5px', backgroundColor: '#f3f4f6' }}>
                    ลาครั้งนี้<br />ครั้ง (วัน)
                  </th>
                  <th style={{ border: '1px solid #1f2937', padding: '5px', backgroundColor: '#f3f4f6' }}>
                    รออนุมัติ<br />ครั้ง (วัน)
                  </th>
                  <th style={{ border: '1px solid #1f2937', padding: '5px', backgroundColor: '#f3f4f6' }}>
                    รวมเป็น<br />ครั้ง (วัน)
                  </th>
                </tr>
              </thead>
              <tbody>
                {statRows.map((sr) => (
                  <tr key={sr.label} style={{ textAlign: 'center', fontVariantNumeric: 'tabular-nums' }}>
                    <td style={{ border: '1px solid #1f2937', padding: '5px', fontWeight: 600 }}>
                      {sr.label}
                    </td>
                    <td style={{ border: '1px solid #1f2937', padding: '5px' }}>{sr.prev}</td>
                    <td style={{ border: '1px solid #1f2937', padding: '5px' }}>{sr.cur}</td>
                    <td style={{ border: '1px solid #1f2937', padding: '5px' }}>{sr.pending}</td>
                    <td style={{ border: '1px solid #1f2937', padding: '5px' }}>{sr.total}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div style={{ textAlign: 'center', marginTop: '20px', fontSize: '13.5px', lineHeight: 1.8 }}>
              {rec.hrReviewerComment && (
                <div style={{ fontSize: '12px', color: '#374151', marginBottom: '6px' }}>
                  ความเห็นผู้ตรวจสอบ: {rec.hrReviewerComment}
                </div>
              )}
              <div>
                (ลงชื่อ) {renderSigSlot(hrReviewerSig)} ผู้ตรวจสอบ
              </div>
              <div>({rec.hrReviewerName || SCHOOL_INFO.hrReviewerName})</div>
              <div>
                ตำแหน่ง{' '}
                <span className="official-fill" style={{ minWidth: '155px' }}>
                  {SCHOOL_INFO.hrReviewerTitle}
                </span>
              </div>
              <div>
                วันที่ <span className="official-fill" style={{ minWidth: '135px' }}>{hrSignDateText}</span>
              </div>
            </div>
          </div>

          <div>
            <div style={{ marginBottom: '12px' }}>
              <div style={{ fontWeight: 700, marginBottom: '4px' }}>ความเห็นผู้บังคับบัญชา</div>
              <div
                style={{
                  borderBottom: '1px dotted #1f2937',
                  minHeight: '26px',
                  textAlign: 'center',
                  fontSize: '13.5px',
                  paddingTop: '2px',
                }}
              >
                {rec.approverComment || ''}
              </div>
              <div style={{ borderBottom: '1px dotted #1f2937', minHeight: '24px' }} />
            </div>

            <div style={{ marginBottom: '16px' }}>
              <div style={{ fontWeight: 700, marginBottom: '6px' }}>คำสั่ง</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '24px' }}>
                <span>
                  <span className="official-box">{rec.status === 'อนุมัติแล้ว' ? '✓' : ''}</span> อนุญาต
                </span>
                <span>
                  <span className="official-box">{rec.status === 'ไม่อนุมัติ' ? '✓' : ''}</span> ไม่อนุมัติ
                </span>
              </div>
            </div>

            <div style={{ textAlign: 'center', marginTop: '18px', fontSize: '13.5px', lineHeight: 1.8 }}>
              <div>(ลงชื่อ) {renderSigSlot(approverSig)}</div>
              <div>({SCHOOL_INFO.directorName})</div>
              <div>
                ตำแหน่ง{' '}
                <span className="official-fill" style={{ minWidth: '175px' }}>
                  {SCHOOL_INFO.directorTitle}
                </span>
              </div>
              <div>
                วันที่ <span className="official-fill" style={{ minWidth: '135px' }}>{signDateText}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderSummarySheet = () => {
    const summaryFy = fiscalYearBE ?? getCurrentFiscalYearBE();
    const fyLeaves = leaves.filter((l) => isLeaveInFiscalYear(l, summaryFy));
    const rows = buildPersonSummaryRows(users, fyLeaves);
    const todayText = formatShortThaiDate(getTodayIsoDate());
    return (
      <div
        ref={sheetRef}
        className="official-sheet p-5 sm:p-9 mx-auto"
        style={{ backgroundColor: '#ffffff', color: '#111827', maxWidth: '794px' }}
      >
        <div style={{ textAlign: 'center', marginBottom: '18px' }}>
          <img
            src={activeLogo}
            alt={`ตรา${SCHOOL_INFO.name}`}
            referrerPolicy="no-referrer"
            style={{
              width: '68px',
              height: '68px',
              objectFit: 'contain',
              display: 'block',
              margin: '0 auto 6px',
            }}
          />
          <div style={{ fontSize: '19px', fontWeight: 700 }}>
            รายงานสรุปการลางานราชการครูและบุคลากรฯ
          </div>
          <div style={{ fontSize: '15px', marginTop: '2px' }}>{SCHOOL_INFO.name} · {SCHOOL_INFO.district}</div>
          <div style={{ fontSize: '13px', color: '#374151', marginTop: '2px', fontWeight: 600 }}>
            ประจำปีงบประมาณ พ.ศ. {summaryFy} ({formatFiscalYearRangeThai(summaryFy)})
          </div>
          <div style={{ fontSize: '12px', color: '#4b5563', marginTop: '2px' }}>
            ข้อมูล ณ วันที่ {todayText}
          </div>
        </div>

        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
          <thead>
            <tr style={{ backgroundColor: '#f3f4f6' }}>
              <th style={{ border: '1px solid #9ca3af', padding: '7px', textAlign: 'left' }}>ชื่อ-สกุล</th>
              <th style={{ border: '1px solid #9ca3af', padding: '7px', textAlign: 'left' }}>ตำแหน่ง</th>
              <th style={{ border: '1px solid #9ca3af', padding: '7px', textAlign: 'center' }}>ลาป่วย</th>
              <th style={{ border: '1px solid #9ca3af', padding: '7px', textAlign: 'center' }}>ลากิจ</th>
              <th style={{ border: '1px solid #9ca3af', padding: '7px', textAlign: 'center' }}>ลาคลอด</th>
              <th style={{ border: '1px solid #9ca3af', padding: '7px', textAlign: 'center' }}>ลาอุปสมบทฯ</th>
              <th style={{ border: '1px solid #9ca3af', padding: '7px', textAlign: 'center' }}>รวมทั้งหมด</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.user.id} style={{ fontVariantNumeric: 'tabular-nums' }}>
                <td style={{ border: '1px solid #9ca3af', padding: '7px', fontWeight: 600 }}>
                  {r.user.name}
                </td>
                <td style={{ border: '1px solid #9ca3af', padding: '7px' }}>{r.user.position}</td>
                <td style={{ border: '1px solid #9ca3af', padding: '7px', textAlign: 'center' }}>
                  {formatCountAndDays(r.stats['ลาป่วย'].count, r.stats['ลาป่วย'].days)}
                </td>
                <td style={{ border: '1px solid #9ca3af', padding: '7px', textAlign: 'center' }}>
                  {formatCountAndDays(r.stats['ลากิจส่วนตัว'].count, r.stats['ลากิจส่วนตัว'].days)}
                </td>
                <td style={{ border: '1px solid #9ca3af', padding: '7px', textAlign: 'center' }}>
                  {formatCountAndDays(r.stats['ลาคลอดบุตร'].count, r.stats['ลาคลอดบุตร'].days)}
                </td>
                <td style={{ border: '1px solid #9ca3af', padding: '7px', textAlign: 'center' }}>
                  {formatCountAndDays(
                    r.stats['ลาอุปสมบท/ประกอบพิธีฮัจย์'].count,
                    r.stats['ลาอุปสมบท/ประกอบพิธีฮัจย์'].days
                  )}
                </td>
                <td style={{ border: '1px solid #9ca3af', padding: '7px', textAlign: 'center', fontWeight: 700 }}>
                  {formatCountAndDays(r.totalCount, r.totalDays)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-[#251933]/55 overflow-y-auto print-only-container"
      onClick={onClose}
    >
        <div
          className="w-full max-w-[840px] my-4 rounded-2xl bg-white shadow-2xl border border-[#f2dae5] overflow-hidden print-only-container"
          onClick={(e) => e.stopPropagation()}
        >
        {/* Action Header */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-[#f2dae5] bg-[#fff9fb]">
          <h3 className="font-display text-base font-bold text-[#3b2847]">
            {mode === 'single'
              ? 'พรีวิวแบบฟอร์มใบลาทางราชการ (A4)'
              : 'พรีวิวรายงานสรุปการลางาน (A4)'}
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleSavePdf}
              disabled={exporting}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-xl bg-[#c73e73] text-white hover:bg-[#a82f5e] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {exporting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  กำลังสร้าง PDF...
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" />
                  บันทึกเป็น PDF
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-xl border border-[#edd5e0] bg-white text-[#3b2847] hover:bg-[#fff0f6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              พิมพ์เอกสาร
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl border border-[#edd5e0] bg-white text-[#3b2847] hover:bg-[#fff0f6] transition-colors cursor-pointer"
              aria-label="ปิดหน้าต่าง"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Inline Notice */}
        {notice && (
          <div
            className={`no-print px-5 py-2.5 text-xs font-medium flex items-center gap-2 border-b ${
              notice.type === 'ok'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : notice.type === 'err'
                ? 'bg-rose-50 text-rose-800 border-rose-200'
                : 'bg-amber-50 text-amber-900 border-amber-200'
            }`}
          >
            {notice.type === 'ok' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
            <span>{notice.text}</span>
          </div>
        )}

        {/* Scrollable Sheet Preview */}
        <div className="max-h-[82vh] overflow-auto bg-[#f4f1f7] sm:p-5 print-only-container">
          <div className="bg-white shadow-sm rounded-lg min-w-[640px] sm:min-w-0 print-only-container">
            {mode === 'single' && record ? renderSingleLeaveSheet(record) : renderSummarySheet()}
          </div>
        </div>
      </div>
    </div>
  );
};
