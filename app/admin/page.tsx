<table
  style={{
    width: "100%",
    borderCollapse: "collapse",
    minWidth: 1150,
    textAlign: "center",
  }}
>
  <thead>
    <tr>
      <th style={{ textAlign: "center" }}>الرمز</th>
      <th style={{ textAlign: "center" }}>الأداة</th>
      <th style={{ textAlign: "center" }}>النوع</th>
      <th style={{ textAlign: "center" }}>الدخول</th>
      <th style={{ textAlign: "center" }}>هدف 1</th>
      <th style={{ textAlign: "center" }}>هدف 2</th>
      <th style={{ textAlign: "center" }}>هدف 3</th>
      <th style={{ textAlign: "center" }}>الوقف</th>
      <th style={{ textAlign: "center" }}>الحالة</th>
      <th style={{ textAlign: "center" }}>ملاحظات</th>
      <th style={{ textAlign: "center" }}>إجراء</th>
    </tr>
  </thead>

  <tbody>
    {trades.map((trade) => (
      <tr key={trade.id}>
        <td
          style={{
            textAlign: "center",
            verticalAlign: "middle",
          }}
        >
          <strong>{trade.symbol}</strong>
        </td>

        <td
          style={{
            textAlign: "center",
            verticalAlign: "middle",
          }}
        >
          {trade.asset_type === "option"
            ? "أوبشن"
            : "سهم"}
        </td>

        <td
          style={{
            textAlign: "center",
            verticalAlign: "middle",
          }}
        >
          {trade.asset_type === "option" ? (
            <strong
              className={
                trade.option_type === "call"
                  ? "green"
                  : "red"
              }
            >
              {trade.option_type === "call"
                ? "CALL"
                : "PUT"}
            </strong>
          ) : (
            <span className="gold">سهم</span>
          )}
        </td>

        <td
          style={{
            textAlign: "center",
            verticalAlign: "middle",
          }}
        >
          {trade.entry_price ?? "-"}
        </td>

        <td
          style={{
            textAlign: "center",
            verticalAlign: "middle",
          }}
        >
          {trade.target_1 ?? "-"}
        </td>

        <td
          style={{
            textAlign: "center",
            verticalAlign: "middle",
          }}
        >
          {trade.target_2 ?? "-"}
        </td>

        <td
          style={{
            textAlign: "center",
            verticalAlign: "middle",
          }}
        >
          {trade.target_3 ?? "-"}
        </td>

        <td
          className="red"
          style={{
            textAlign: "center",
            verticalAlign: "middle",
          }}
        >
          {trade.stop_loss ?? "-"}
        </td>

        <td
          style={{
            textAlign: "center",
            verticalAlign: "middle",
          }}
        >
          {statusLabel(trade.status)}
        </td>

        <td
          style={{
            textAlign: "center",
            verticalAlign: "middle",
          }}
        >
          {trade.notes || "-"}
        </td>

        <td
          style={{
            textAlign: "center",
            verticalAlign: "middle",
            position: "relative",
          }}
        >
          <div
            style={{
              display: "flex",
              gap: 7,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <details>
              <summary
                style={{
                  cursor: "pointer",
                  background: "#3b3012",
                  color: "#ffd84d",
                  border: "1px solid #75601f",
                  borderRadius: 8,
                  padding: "7px 10px",
                  whiteSpace: "nowrap",
                }}
              >
                ✏️ تعديل
              </summary>

              <div
                style={{
                  position: "absolute",
                  zIndex: 20,
                  background: "#111318",
                  border: "1px solid #6a5620",
                  borderRadius: 12,
                  padding: 14,
                  width: 310,
                  marginTop: 7,
                  boxShadow:
                    "0 10px 30px rgba(0,0,0,.5)",
                  textAlign: "right",
                }}
              >
                <form action={updateTrade}>
                  <input
                    type="hidden"
                    name="trade_id"
                    value={trade.id}
                  />

                  <label>
                    سعر الدخول
                    <input
                      type="number"
                      step="0.01"
                      name="entry_price"
                      defaultValue={
                        trade.entry_price ?? ""
                      }
                      style={smallInputStyle}
                    />
                  </label>

                  <label>
                    الهدف الأول
                    <input
                      type="number"
                      step="0.01"
                      name="target_1"
                      defaultValue={
                        trade.target_1 ?? ""
                      }
                      style={smallInputStyle}
                    />
                  </label>

                  <label>
                    الهدف الثاني
                    <input
                      type="number"
                      step="0.01"
                      name="target_2"
                      defaultValue={
                        trade.target_2 ?? ""
                      }
                      style={smallInputStyle}
                    />
                  </label>

                  <label>
                    الهدف الثالث
                    <input
                      type="number"
                      step="0.01"
                      name="target_3"
                      defaultValue={
                        trade.target_3 ?? ""
                      }
                      style={smallInputStyle}
                    />
                  </label>

                  <label>
                    وقف الخسارة
                    <input
                      type="number"
                      step="0.01"
                      name="stop_loss"
                      defaultValue={
                        trade.stop_loss ?? ""
                      }
                      style={smallInputStyle}
                    />
                  </label>

                  <label>
                    حالة الصفقة
                    <select
                      name="status"
                      defaultValue={
                        trade.status || "waiting"
                      }
                      style={smallInputStyle}
                    >
                      <option value="waiting">
                        قائمة المراقبة
                      </option>

                      <option value="entered">
                        تم الدخول
                      </option>

                      <option value="open">
                        مفتوحة
                      </option>

                      <option value="target1">
                        تحقق الهدف الأول
                      </option>

                      <option value="target2">
                        تحقق الهدف الثاني
                      </option>

                      <option value="target3">
                        تحقق الهدف الثالث
                      </option>

                      <option value="stopped">
                        وقف خسارة
                      </option>

                      <option value="closed">
                        مغلقة
                      </option>
                    </select>
                  </label>

                  <label>
                    الملاحظات
                    <textarea
                      name="notes"
                      rows={3}
                      defaultValue={
                        trade.notes || ""
                      }
                      style={{
                        ...smallInputStyle,
                        resize: "vertical",
                      }}
                    />
                  </label>

                  <button
                    type="submit"
                    style={{
                      width: "100%",
                      marginTop: 10,
                      background: "#d8aa19",
                      color: "#111",
                      border: "none",
                      borderRadius: 8,
                      padding: 9,
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    💾 حفظ التعديل
                  </button>
                </form>
              </div>
            </details>

            <form action={deleteTrade}>
              <input
                type="hidden"
                name="trade_id"
                value={trade.id}
              />

              <button
                type="submit"
                style={{
                  background: "#351515",
                  color: "#ff8a8a",
                  border: "1px solid #733",
                  borderRadius: 8,
                  padding: "7px 10px",
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                }}
              >
                🗑 حذف
              </button>
            </form>
          </div>
        </td>
      </tr>
    ))}
  </tbody>
</table>
