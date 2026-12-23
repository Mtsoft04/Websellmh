import Link from "next/link";
import styles from "./footer.module.css";

const website = "https://manhhungsoft.mtsoft.id.vn/";
const groups = [
  {
    title: "Chính sách",
    links: [
      ["chinh-sach-bao-mat.html", "Chính sách bảo mật thông tin"],
      ["dieu-khoan-su-dung.html", "Điều khoản sử dụng dịch vụ"],
      ["chinh-sach-thanh-toan.html", "Chính sách thanh toán"],
      ["chinh-sach-gia-han.html", "Chính sách gia hạn"],
      ["chinh-sach-dung-thu.html", "Chính sách dùng thử"],
      ["chinh-sach-ho-tro.html", "Chính sách hỗ trợ khách hàng"],
      ["chinh-sach-du-lieu.html", "Chính sách xử lý dữ liệu và lưu trữ"],
      ["chinh-sach-cham-dut.html", "Chính sách chấm dứt dịch vụ"],
    ],
  },
  {
    title: "Liên kết nhanh",
    links: [
      ["gioi-thieu.html", "Giới thiệu"],
      ["giai-phap.html", "Giải pháp"],
      ["du-an.html", "Dự án"],
      ["tin-tuc.html", "Tin tức"],
      ["phan-mem.html", "Phần mềm theo lĩnh vực"],
      ["ho-tro.html", "Trung tâm hỗ trợ"],
      ["faq.html", "Câu hỏi thường gặp"],
      ["lien-he.html", "Liên hệ"],
    ],
  },
  {
    title: "Sản phẩm & dịch vụ",
    links: [
      ["san-pham.html?s=mhs-billsync", "MHS BillSync"],
      [
        "dich-vu.html?s=phat-trien-phan-mem-theo-yeu-cau",
        "Phát triển phần mềm theo yêu cầu",
      ],
      ["san-pham.html?s=timesheets", "TimeSheets"],
      ["dich-vu.html?s=thiet-ke-website", "Thiết kế và phát triển website"],
      [
        "dich-vu.html?s=phat-trien-ung-dung-di-dong",
        "Phát triển ứng dụng di động",
      ],
      [
        "dich-vu.html?s=he-thong-quan-tri-doanh-nghiep",
        "Phát triển hệ thống quản trị doanh nghiệp",
      ],
      [
        "dich-vu.html?s=tich-hop-api-he-thong",
        "Tích hợp API và hệ thống bên thứ ba",
      ],
      ["dich-vu.html?s=tich-hop-ai-iot", "Tích hợp AI và IoT"],
      ["dich-vu.html?s=tu-van-chuyen-doi-so", "Tư vấn chuyển đổi số"],
      [
        "dich-vu.html?s=cung-cap-thiet-bi-cong-nghe",
        "Cung cấp thiết bị và giải pháp công nghệ",
      ],
      ["/admin", "Đăng nhập quản trị"],
    ],
  },
] as const;

export default function Footer() {
  return (
    <footer className={styles.footer} aria-label="Đơn vị phát triển ứng dụng">
      <div className={styles.grid}>
        <div>
          <strong>
            <a href={website}>MẠNH HƯNG SOFTWARE</a>
          </strong>
          <p className={styles.english} lang="en">
            MANH HUNG SOFTWARE COMPANY LIMITED
          </p>
          <p>Giải pháp phần mềm, ứng dụng và chuyển đổi số cho doanh nghiệp.</p>
          <p>
            Điện thoại: <a href="tel:0982899620">0982.899.620</a>
            <br />
            Email: <a href="mailto:mtsoft@gmail.com">mtsoft@gmail.com</a>
            <br />
            Hà Nội, Việt Nam
          </p>
          <p>
            <a
              href="https://web.facebook.com/mtsoft25"
              target="_blank"
              rel="noopener"
            >
              Fanpage Facebook
            </a>
          </p>
        </div>
        {groups.map(({ title, links }) => (
          <nav key={title} aria-label={title}>
            <h2>{title}</h2>
            <ul>
              {links.map(([path, label]) => (
                <li key={path}>
                  {path === "/admin" ? (
                    <Link href={path}>{label}</Link>
                  ) : (
                    <a href={website + path}>{label}</a>
                  )}
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className={styles.copyright}>
        © 2026 Công ty TNHH Phần mềm Mạnh Hưng (Manh Hung Software Company
        Limited). Bảo lưu mọi quyền.
      </div>
    </footer>
  );
}
